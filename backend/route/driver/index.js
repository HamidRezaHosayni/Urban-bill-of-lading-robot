import express from 'express';
import multer from 'multer';
import * as XLSX from 'xlsx';
import {
  driverSchema,
  updateDriverSchema,
  driverQuerySchema,
  buildDriverFilter,
  buildDriverSort,
  mapExcelRowToDriver,
  objectIdSchema,
  bulkIdsSchema,             
  bulkDailyLimitSchema,
  mapDriverToExcelRow
} from './function.js';

import { getSubmissionStatsForDrivers } from '../../service/submission_service.js';
import { unblockDriver, otpFailureOf, OTP_FAILURE_MAX } from '../../service/driver_service.js';
import { fetchLastBarname } from '../../modules/barname-bot/index.js';


import {
  createDriver,
  findDriverByNationalCode,
  getDriversPage,
  getDriverStats,
  getDriverCities,
  getDriverByIdSafe,
  getDriverById,
  updateDriverById,
  deleteDriverById,
  runSubmissionMaintenance,
  resetDriverStats,          // ← اضافه شود
  setDailySendLimit, 
} from '../../service/driver_service.js';
import { resetDriverQuota } from '../../modules/barname-bot/index.js';


import { DriverModel } from '../../model/driverModel.js';
import { DriverGroupModel } from '../../model/driverGroupModel.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';
import { logSuccess } from '../../service/logger_service.js';
import { resetDriverForReturn } from '../../service/driver_service.js';
import { driverFullName } from '../waybill/function.js';

const router = express.Router();

const DEFAULT_STATS = { total:0, success:0, failed:0, issued:0, awaiting:0, blocked:0, locked:0, auto:0, manual:0, successRate:0, lastAttemptAt:null, lastOk:false, lastMessage:'', otpUnfulfilled:0, otpWrong:0 };

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'application/octet-stream',
    ];
    if (allowed.includes(file.mimetype) || /\.(xlsx|xls)$/i.test(file.originalname)) cb(null, true);
    else cb(new Error('فقط فایل‌های اکسل (xlsx, xls) مجاز هستند'));
  },
});

const uploadExcel = (req, res, next) =>
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({
        success: false,
        message:
          err.code === 'LIMIT_FILE_SIZE'
            ? 'حجم فایل نباید بیشتر از ۵ مگابایت باشد'
            : err.message,
      });
    }
    next();
  });

// ═══════════════════════════════════════════════
// STATIC ROUTES (بدون پارامتر) — باید اول تعریف شوند
// ═══════════════════════════════════════════════

// ─────────── POST /api/driver ───────────
router.post('/', authMiddleware, async (req, res) => {
  try {
    const parsed = driverSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues?.[0]?.message 
        || parsed.error.errors?.[0]?.message 
        || 'اطلاعات واردشده نامعتبر است',
        errors: parsed.error.errors,
      });
    }
    if (await findDriverByNationalCode(parsed.data.nationalCode)) {
      return res.status(409).json({ success: false, message: 'راننده‌ای با این کد ملی قبلاً ثبت شده است.' });
    }
    const driver = await createDriver(parsed.data, req.user._id);


    await logSuccess({
      module: 'drivers',
      action: 'create',
      userId: req.user._id,
      userName: `${req.user.firstName} ${req.user.lastName}`,
      message: `راننده جدید با کد ملی ${parsed.data.nationalCode} ثبت شد.`,
      ip: req.ip,
    });


    res.status(201).json({
      success: true,
      message: 'راننده با موفقیت ثبت شد.',
      driver: {
        _id: driver._id,
        nationalCode: driver.nationalCode,
        botStatus: driver.botStatus,
        createdAt: driver.createdAt,
      },
    });
  } catch (error) {
    console.error('Create Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver/batch-import ───────────
router.post('/batch-import', authMiddleware, uploadExcel, async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'فایلی دریافت نشد' });

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
    if (!rows.length) return res.status(400).json({ success: false, message: 'فایل اکسل خالی است.' });

    const results = { total: rows.length, success: 0, failed: 0, errors: [] };

    for (let i = 0; i < rows.length; i++) {
      const rowNumber = i + 2;
      const payload = mapExcelRowToDriver(rows[i]);
      try {
        const parsed = driverSchema.safeParse(payload);
        if (!parsed.success) {
          results.failed++;
          results.errors.push({
            row: rowNumber,
            nationalCode: payload.nationalCode || 'نامشخص',
            error: parsed.error.errors[0]?.message || 'خطای اعتبارسنجی',
          });
          continue;
        }
        if (await findDriverByNationalCode(payload.nationalCode)) {
          results.failed++;
          results.errors.push({ row: rowNumber, nationalCode: payload.nationalCode, error: 'کد ملی تکراری است' });
          continue;
        }
        await createDriver(parsed.data, req.user._id);
        results.success++;
      } catch (error) {
        results.failed++;
        results.errors.push({
          row: rowNumber,
          nationalCode: payload.nationalCode || 'نامشخص',
          error: error.message || 'خطای ناشناخته',
        });
      }
    }

    res.json({
      success: true,
      message: `ثبت گروهی انجام شد: ${results.success} موفق، ${results.failed} ناموفق از ${results.total} ردیف`,
      results,
    });
  } catch (error) {
    console.error('Batch Import Error:', error);
    res.status(500).json({ success: false, message: 'خطا در پردازش فایل اکسل' });
  }
});

// ─────────── POST /api/driver/bulk-toggle-active ───────────

router.post('/bulk-toggle-active', authMiddleware, async (req, res) => {
  try {
    const { driverIds, isActive } = req.body ?? {};

    if (!Array.isArray(driverIds) || driverIds.length === 0) {
      return res.status(400).json({ success: false, message: 'لیست شناسه راننده‌ها الزامی است.' });
    }
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({ success: false, message: 'وضعیت (isActive) باید true یا false باشد.' });
    }

    const objectIdRegex = /^[a-f\d]{24}$/i;
    const validIds = driverIds.filter((id) => objectIdRegex.test(String(id)));
    if (validIds.length === 0) {
      return res.status(400).json({ success: false, message: 'هیچ شناسه معتبری یافت نشد.' });
    }

    const drivers = await DriverModel.find({
      _id: { $in: validIds },
      userId: req.user._id,
    }).select('_id botStatus');

    if (drivers.length === 0) {
      return res.status(404).json({ success: false, message: 'هیچ راننده‌ای یافت نشد.' });
    }

    // راننده‌های در حال پردازش تغییر نمی‌کنند
    const processingIds = drivers
      .filter((d) => ['queued', 'running'].includes(d.botStatus))
      .map((d) => String(d._id));

    const updatableIds = drivers
      .filter((d) => !['queued', 'running'].includes(d.botStatus))
      .map((d) => d._id);

    let modifiedCount = 0;
    if (updatableIds.length > 0) {
      const result = await DriverModel.updateMany(
        { _id: { $in: updatableIds }, userId: req.user._id },
        { $set: { isActive } }
      );
      modifiedCount = result.modifiedCount ?? updatableIds.length;
    }

    const actionText = isActive ? 'فعال' : 'غیرفعال';
    const message =
      modifiedCount > 0
        ? `${modifiedCount} راننده ${actionText} شد.` +
          (processingIds.length > 0
            ? ` ${processingIds.length} راننده به دلیل در حال پردازش بودن رد شدند.`
            : '')
        : `هیچ راننده‌ای ${actionText} نشد.` +
          (processingIds.length > 0 ? ` ${processingIds.length} راننده در حال پردازش هستند.` : '');

    res.json({ success: true, message, modifiedCount, skippedCount: processingIds.length });
  } catch (error) {
    console.error('Bulk Toggle Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver/bulk-reset-stats ───────────
router.post('/bulk-reset-stats', authMiddleware, async (req, res) => {
  try {
    const parsed = bulkIdsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const msg = parsed.error?.issues?.[0]?.message || parsed.error?.errors?.[0]?.message || 'ورودی نامعتبر است';
      return res.status(400).json({ success: false, message: msg });
    }
    const r = await resetDriverStats(req.user._id, parsed.data.driverIds);
    res.json({
      success: true,
      message: `آمار ${r.updatedDrivers} راننده صفر شد (${r.deletedLogs} رکورد تاریخچه حذف شد).`,
      ...r,
    });
  } catch (error) {
    console.error('Bulk Reset Stats Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver/bulk-set-daily-limit ───────────
router.post('/bulk-set-daily-limit', authMiddleware, async (req, res) => {
  try {
    const parsed = bulkDailyLimitSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const msg = parsed.error?.issues?.[0]?.message || parsed.error?.errors?.[0]?.message || 'ورودی نامعتبر است';
      return res.status(400).json({ success: false, message: msg });
    }
    const n = await setDailySendLimit(req.user._id, parsed.data.driverIds, parsed.data.dailyLimit);
    res.json({
      success: true,
      updated: n,
      message: parsed.data.dailyLimit === 0
        ? `سقف روزانه برای ${n} راننده برداشته شد (بدون محدودیت).`
        : `سقف ${parsed.data.dailyLimit} ارسال در روز برای ${n} راننده تنظیم شد.`,
    });
  } catch (error) {
    console.error('Bulk Daily Limit Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver/bulk-set-daily-limit ───────────

router.post('/bulk-set-daily-limit', authMiddleware, async (req, res) => {
  try {
    const parsed = bulkDailyLimitSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message });
    }
    const n = await setDailySendLimit(req.user._id, parsed.data.driverIds, parsed.data.dailyLimit);
    res.json({
      success: true,
      updated: n,
      message: parsed.data.dailyLimit === 0
        ? `سقف روزانه برای ${n} راننده برداشته شد (بدون محدودیت).`
        : `سقف ${parsed.data.dailyLimit} ارسال در روز برای ${n} راننده تنظیم شد.`,
    });
  } catch (error) {
    console.error('Bulk Daily Limit Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/driver/fetch-from-samaneh ───────────
router.post('/fetch-from-samaneh', authMiddleware, async (req, res) => {
  try {
    const { nationalCode, password } = req.body;

    if (!nationalCode || !password) {
      return res.status(400).json({ success: false, message: 'کد ملی و رمز عبور الزامی هستند.' });
    }

    const result = await fetchLastBarname(nationalCode, password);

    if (!result.success) {
      const statusCode = result.error?.retryable === false ? 409 : 500;
      return res.status(statusCode).json({
        success: false,
        message: result.message,
        error: result.error,
      });
    }

    res.json({
      success: true,
      message: result.message,
      data: result.data,
    });
  } catch (error) {
    console.error('Fetch From Samaneh Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/driver/export ───────────
router.get('/export', authMiddleware, async (req, res) => {
  try {
    const { status, groupId } = req.query;

    // ساخت فیلتر
    const filter = { userId: req.user._id };
    
    if (status && status !== 'all') {
      filter.botStatus = status;
    }
    
    if (groupId && groupId !== 'all') {
      filter.groupId = groupId;
    }

    // دریافت همه رانندگان (بدون pagination)
    const drivers = await DriverModel.find(filter).lean();

    if (!drivers || drivers.length === 0) {
      return res.status(404).json({ success: false, message: 'هیچ راننده‌ای برای export یافت نشد.' });
    }

    // تبدیل به ردیف‌های اکسل
    const rows = drivers.map(mapDriverToExcelRow);

    // ساخت workbook
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // تنظیم عرض ستون‌ها
    ws['!cols'] = Object.keys(rows[0]).map(() => ({ wch: 20 }));

    XLSX.utils.book_append_sheet(wb, ws, 'رانندگان');

    // تولید buffer
    const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

    // نام فایل با تاریخ
    const dateStr = new Date().toISOString().split('T')[0];
    const filename = `drivers-backup-${dateStr}.xlsx`;

    // ارسال فایل
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length);
    res.send(buffer);

  } catch (error) {
    console.error('Export Error:', error);
    res.status(500).json({ success: false, message: 'خطا در export رانندگان.' });
  }
});

// ─────────── GET /api/driver ───────────
router.get('/', authMiddleware, async (req, res) => {
  try {
    await runSubmissionMaintenance(req.user._id);

    const parsed = driverQuerySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'پارامترهای فیلتر نامعتبر است' });

    const q = parsed.data;
    const { items, total } = await getDriversPage(
      buildDriverFilter(req.user._id, q),
      buildDriverSort(q.sort),
      q.page,
      q.limit
    );

    // اضافه کردن نام گروه به هر راننده
      const statsMap = await getSubmissionStatsForDrivers(req.user._id, items.map((i) => i._id));

    const enrichedItems = await Promise.all(
      items.map(async (item) => {
        let groupName = null;
        if (item.groupId) {
          try {
            const group = await DriverGroupModel.findById(item.groupId).select('name').lean();
            groupName = group?.name || null;
          } catch { groupName = null; }
        }
        const st = { ...(statsMap[String(item._id)] || DEFAULT_STATS) };
        st.otpUnfulfilled = item.otpUnfulfilledToday || 0;
        st.otpWrong = item.otpWrongToday || 0;
        return { ...item, groupName, submissionStats: st };
      })
    );

    res.json({
      success: true,
      items: enrichedItems,
      total,
      page: q.page,
      limit: q.limit,
      pages: Math.max(1, Math.ceil(total / q.limit)),
    });
  } catch (error) {
    console.error('Get Drivers Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/driver/meta ───────────
router.get('/meta', authMiddleware, async (req, res) => {
  try {
    await runSubmissionMaintenance(req.user._id);
    const [stats, cities] = await Promise.all([
      getDriverStats(req.user._id),
      getDriverCities(req.user._id),
    ]);
    res.json({ success: true, stats, cities });
  } catch (error) {
    console.error('Driver Meta Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ═══════════════════════════════════════════════
// DYNAMIC ROUTES (با پارامتر :id) — باید بعد از static بیایند
// ═══════════════════════════════════════════════

// ─────────── POST /api/driver/:id/toggle-active ───────────
router.post('/:id/toggle-active', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    }

    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) {
      return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    }

    if (['queued', 'running'].includes(driver.botStatus)) {
      return res.status(409).json({
        success: false,
        message: 'راننده در حال پردازش است؛ پس از اتمام می‌توانید وضعیت را تغییر دهید.',
      });
    }

    const fullName =
      `${driver.barnameData?.driverFirstName || ''} ${driver.barnameData?.driverLastName || ''}`.trim() || 'راننده';

    // ───────── حالت خاص: راننده مسدود (blocked) ─────────
      if (driver.botStatus === 'blocked') {
        const siteBlocked = ['otp_wrong_twice', 'site_blocked'].includes(driver.lockReason);
        const lockStillActive = driver.lockedUntil && new Date(driver.lockedUntil) > new Date();

        if (siteBlocked && lockStillActive) {
          const mins = Math.ceil((new Date(driver.lockedUntil) - Date.now()) / 60000);
          const label = mins >= 60 ? `${Math.ceil(mins / 60)} ساعت` : `${mins} دقیقه`;
          return res.status(409).json({
            success: false,
            message: `زمان مسدودی سامانه هنوز تمام نشده (${label} باقی‌مانده).`,
          });
        }

        const failure = otpFailureOf(driver);
        const confirm = req.body?.confirm === true;
        if (failure >= OTP_FAILURE_MAX && !confirm) {
          return res.status(409).json({
            success: false, needConfirm: true, failureCount: failure,
            message: `این راننده ${failure} بار خطای OTP داشته است. در صورت خطای مجدد، سامانه حساب را مسدود می‌کند. آیا مطمئنید؟`,
          });
        }

        await resetDriverQuota(driver.nationalCode).catch(() => {});

        const canResumeOtp =
          driver.documentId && driver.otpExpiresAt && new Date(driver.otpExpiresAt) > new Date();

        const updated = await unblockDriver(idCheck.data, {
          resumeOtp: canResumeOtp,
          expiresAt: canResumeOtp ? driver.otpExpiresAt : null,
          requestedAt: canResumeOtp ? driver.otpRequestedAt : null,
          documentId: canResumeOtp ? driver.documentId : null,
          resetFailure: confirm || failure >= OTP_FAILURE_MAX,
        });

        return res.json({
          success: true,
          message: canResumeOtp
            ? `«${fullName}» فعال شد. مهلت کد هنوز باز است — می‌توانید کد را دستی وارد کنید.`
            : `«${fullName}» فعال شد. این راننده باید دستی ثبت شود (ربات اجازه ارسال خودکار ندارد).`,
          driver: updated,
        });
      }

      
    // ───────── حالت عادی: فعال / غیرفعال ─────────
    const newIsActive = driver.isActive === false;
    const updated = await DriverModel.findByIdAndUpdate(
      idCheck.data,
      { $set: { isActive: newIsActive } },
      { returnDocument: 'after' }
    ).select('-password');

    res.json({
      success: true,
      message: newIsActive ? `«${fullName}» فعال شد.` : `«${fullName}» غیرفعال شد.`,
      driver: updated,
    });
  } catch (error) {
    console.error('Toggle Active Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});


// ─────────── POST /api/driver/:id/reset-for-return ───────────
router.post('/:id/reset-for-return', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    }

    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) {
      return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    }

    if (driver.botStatus !== 'success') {
      return res.status(409).json({ 
        success: false, 
        message: 'این راننده در وضعیت ثبت نهایی نیست. فقط راننده‌های ثبت‌شده می‌توانند بارنامه برگشت بگیرند.' 
      });
    }

    const updated = await resetDriverForReturn(idCheck.data);
    if (!updated) {
      return res.status(500).json({ success: false, message: 'خطا در آماده‌سازی بارنامه برگشت.' });
    }

    const name = driverFullName(driver);
    res.json({
      success: true,
      message: `«${name}» برای بارنامه برگشت آماده شد. مسیر جدید: ${updated.barnameData.source.cityName} → ${updated.barnameData.destination.cityName}`,
      driver: updated,
    });
  } catch (error) {
    console.error('Reset For Return Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});



// ─────────── GET /api/driver/:id ───────────
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    }

    await runSubmissionMaintenance(req.user._id);
    const driver = await getDriverByIdSafe(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    // اضافه کردن نام گروه
    let groupName = null;
    if (driver.groupId) {
      try {
        const group = await DriverGroupModel.findById(driver.groupId).select('name').lean();
        groupName = group?.name || null;
      } catch {
        groupName = null;
      }
    }

    const statsMap = await getSubmissionStatsForDrivers(req.user._id, [driver._id]);
    const st = { ...(statsMap[String(driver._id)] || DEFAULT_STATS) };
    st.otpUnfulfilled = driver.otpUnfulfilledToday || 0;
    st.otpWrong = driver.otpWrongToday || 0;

    res.json({ success: true, driver: { ...driver, groupName, submissionStats: st } });

  } catch (error) {
    console.error('Get Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── PUT /api/driver/:id ───────────
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    }

    const parsed = updateDriverSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.issues?.[0]?.message 
        || parsed.error.errors?.[0]?.message 
        || 'اطلاعات واردشده نامعتبر است',    
        errors: parsed.error.errors,
      });
    }

    const data = { ...parsed.data };
    if (!data.password) delete data.password; // رمز خالی = حفظ رمز فعلی

    if (data.nationalCode) {
      const duplicate = await findDriverByNationalCode(data.nationalCode, idCheck.data);
      if (duplicate) return res.status(409).json({ success: false, message: 'این کد ملی متعلق به راننده دیگری است.' });
    }

    const updated = await updateDriverById(idCheck.data, req.user._id, data);
    if (!updated) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    res.json({ success: true, message: 'اطلاعات راننده به‌روزرسانی شد.', driver: updated });
  } catch (error) {
    console.error('Update Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطا در به‌روزرسانی اطلاعات' });
  }
});

// ─────────── DELETE /api/driver/:id ───────────
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.id);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    }

    const deleted = await deleteDriverById(idCheck.data, req.user._id);
    if (!deleted) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    res.json({ success: true, message: 'راننده با موفقیت حذف شد.' });
  } catch (error) {
    console.error('Delete Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;