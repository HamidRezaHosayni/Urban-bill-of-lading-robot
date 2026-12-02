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
} from './function.js';
import {
  createDriver,
  findDriverByNationalCode,
  getDriversPage,
  getDriverStats,
  getDriverCities,
  getDriverByIdSafe,
  updateDriverById,
  deleteDriverById,
  runSubmissionMaintenance,
} from '../../service/driver_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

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

// ─────────── POST /api/driver ───────────
router.post('/', authMiddleware, async (req, res) => {
  try {
    const parsed = driverSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'اطلاعات واردشده نامعتبر است',
        errors: parsed.error.errors,
      });
    }
    if (await findDriverByNationalCode(parsed.data.nationalCode)) {
      return res.status(409).json({ success: false, message: 'راننده‌ای با این کد ملی قبلاً ثبت شده است.' });
    }
    const driver = await createDriver(parsed.data, req.user._id);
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

    res.json({
      success: true, items, total, page: q.page, limit: q.limit,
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

// ─────────── GET /api/driver/:id ───────────
router.get('/:id', authMiddleware, async (req, res) => {
  try {
    await runSubmissionMaintenance(req.user._id);
    const driver = await getDriverByIdSafe(req.params.id, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    res.json({ success: true, driver });
  } catch (error) {
    console.error('Get Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── PUT /api/driver/:id ───────────
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const parsed = updateDriverSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: parsed.error.errors[0]?.message || 'اطلاعات واردشده نامعتبر است',
        errors: parsed.error.errors,
      });
    }

    const data = { ...parsed.data };
    if (!data.password) delete data.password; // رمز خالی = حفظ رمز فعلی

    if (data.nationalCode) {
      const duplicate = await findDriverByNationalCode(data.nationalCode, req.params.id);
      if (duplicate) return res.status(409).json({ success: false, message: 'این کد ملی متعلق به راننده دیگری است.' });
    }

    const updated = await updateDriverById(req.params.id, req.user._id, data);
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
    const deleted = await deleteDriverById(req.params.id, req.user._id);
    if (!deleted) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    res.json({ success: true, message: 'راننده با موفقیت حذف شد.' });
  } catch (error) {
    console.error('Delete Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;