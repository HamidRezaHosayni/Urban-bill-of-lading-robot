import express from 'express';
import { logDayQuerySchema, dateParamSchema } from './function.js';
import {
  listLogDays,
  readLogForDay,
  deleteLogDay,
} from '../../service/logger_service.js';
import { authMiddleware, adminMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// فقط مدیر سیستم
router.use(authMiddleware);
router.use(adminMiddleware);

// ─────────── GET /api/system-logs/days ───────────
router.get('/days', async (req, res) => {
  try {
    const days = await listLogDays();
    res.json({ success: true, days });
  } catch (error) {
    console.error('List log days error:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت لیست روزها' });
  }
});

// ─────────── GET /api/system-logs/:date ───────────
router.get('/:date', async (req, res) => {
  try {
    const dateCheck = dateParamSchema.safeParse(req.params.date);
    if (!dateCheck.success) {
      return res.status(400).json({ success: false, message: 'تاریخ نامعتبر است' });
    }

    const q = logDayQuerySchema.safeParse(req.query);
    if (!q.success) {
      return res.status(400).json({ success: false, message: 'پارامترهای فیلتر نامعتبر است' });
    }

    const result = await readLogForDay(req.params.date, {
      level: q.data.level,
      search: q.data.search,
    });

    res.json({ success: true, ...result });
  } catch (error) {
    console.error('Read log day error:', error);
    res.status(500).json({ success: false, message: 'خطا در خواندن لاگ' });
  }
});

// ─────────── DELETE /api/system-logs/:date ───────────
router.delete('/:date', async (req, res) => {
  try {
    const dateCheck = dateParamSchema.safeParse(req.params.date);
    if (!dateCheck.success) {
      return res.status(400).json({ success: false, message: 'تاریخ نامعتبر است' });
    }

    const deleted = await deleteLogDay(req.params.date);

    // ❌ عمداً هیچ لاگی ثبت نمی‌شود تا رکورد «حذف شد» دوباره ظاهر نشود

    res.json({
      success: true,
      message: deleted
        ? `تمام لاگ‌های روز ${req.params.date} به‌طور کامل حذف شد.`
        : 'لاگی برای این تاریخ وجود نداشت.',
    });
  } catch (error) {
    console.error('Delete log day error:', error);
    res.status(500).json({ success: false, message: 'خطا در حذف لاگ‌ها' });
  }
});

export default router;