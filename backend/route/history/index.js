import express from 'express';
import { objectIdSchema, historyQuerySchema, TAB_TYPE, mapHistoryRow } from './function.js';
import { fetchDriverHistory } from '../../modules/barname-bot/history-fetcher.js';
import { getDriverById, getDriversPage } from '../../service/driver_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─────────── GET /api/history/drivers ───────────
// لیست رانندگان کاربر برای انتخاب
router.get('/drivers', authMiddleware, async (req, res) => {
  try {
    const search = String(req.query.search || '').trim();
    const filter = { userId: req.user._id };
    if (search) {
      const rx = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { nationalCode: rx },
        { 'barnameData.driverFirstName': rx },
        { 'barnameData.driverLastName': rx },
        { 'barnameData.driverMobile': rx },
      ];
    }

    const { items, total } = await getDriversPage(filter, { createdAt: -1 }, 1, 100);

    res.json({
      success: true,
      total,
      drivers: items.map((d) => ({
        _id: String(d._id),
        nationalCode: d.nationalCode,
        firstName: d.barnameData?.driverFirstName || '',
        lastName: d.barnameData?.driverLastName || '',
        mobile: d.barnameData?.driverMobile || '',
        plate: {
          t1: d.barnameData?.t1 || '', t2: d.barnameData?.t2 || '',
          t3: d.barnameData?.t3 || '', t4: d.barnameData?.t4 || '',
        },
        botStatus: d.botStatus,
        trackingCode: d.trackingCode || null,
      })),
    });
  } catch (error) {
    console.error('History drivers error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت لیست رانندگان' });
  }
});

// ─────────── GET /api/history/:driverId ───────────
// تاریخچه اسناد حمل همان راننده (لاگین با اطلاعات خودش)
router.get('/:driverId', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه راننده نامعتبر است.' });
    }

    const parsed = historyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'پارامترهای جستجو نامعتبر است.' });
    }
    const q = parsed.data;

    // اطلاعات لاگین از دیتابیس خوانده می‌شود — بدون پاپ‌آپ
    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) {
      return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    }
    if (!driver.nationalCode || !driver.password) {
      return res.status(400).json({
        success: false,
        message: 'کد ملی یا رمز عبور سامانه برای این راننده ثبت نشده است.',
      });
    }

    const result = await fetchDriverHistory(driver.nationalCode, driver.password, {
      type: TAB_TYPE[q.tab],
      pagination: { draw: q.draw, start: q.start, length: q.length },
      filters: {
        fromDate: q.fromDate,
        toDate: q.toDate,
        senderName: q.senderName,
        reciverName: q.reciverName,
        sourceAddress: q.sourceAddress,
        destAddress: q.destAddress,
        docNo: q.docNo,
        driverNationalCode: q.tab === 'daily' ? driver.nationalCode : null,
      },
    });

    res.json({
      success: true,
      recordsTotal: result.recordsTotal,
      recordsFiltered: result.recordsFiltered,
      data: result.data.map(mapHistoryRow),
    });
  } catch (error) {
    console.error('History fetch error:', error?.message);
    res.status(502).json({
      success: false,
      message: error?.message || 'خطا در دریافت تاریخچه از سامانه مرکزی',
    });
  }
});

export default router;