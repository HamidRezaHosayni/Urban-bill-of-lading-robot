import express from 'express';
import { objectIdSchema, autoStartSchema, logsQuerySchema, driverFullName } from './function.js';
import { getDriverById, getDriverByIdSafe } from '../../service/driver_service.js';
import {
  startAutoQueue,
  stopQueue,
  enqueueSingleDriver,
  getQueueState,
  resetQueueIfIdle,
} from '../../service/submission_queue.js';
import { getSubmissionLogs } from '../../service/submission_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();

// ─────────── POST /api/waybill/submit/:driverId ───────────
router.post('/submit/:driverId', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) {
      return res.status(400).json({ success: false, message: 'شناسه راننده نامعتبر است.' });
    }

    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    if (driver.botStatus === 'success') {
      return res.status(409).json({ success: false, message: 'بارنامه این راننده قبلاً ثبت نهایی شده است.' });
    }
    if (driver.botStatus === 'awaiting_otp') {
      return res.status(409).json({
        success: false,
        message: 'ثبت اولیه انجام شده و کد پیامکی ارسال شده است. ثبت مجدد باعث ایجاد سند یتیم می‌شود.',
        documentId: driver.documentId,
      });
    }
    if (['queued', 'running'].includes(driver.botStatus)) {
      return res.status(409).json({ success: false, message: 'این راننده در صف یا در حال ارسال است.' });
    }
    if (driver.botStatus === 'blocked') {
      return res.status(403).json({
        success: false,
        message: driver.lastError || 'حساب این راننده مسدود است یا سند تأییدنشده دارد.',
      });
    }
    if (driver.lockedUntil && new Date(driver.lockedUntil) > new Date()) {
      const minutes = Math.ceil((new Date(driver.lockedUntil) - Date.now()) / 60000);
      return res.status(423).json({
        success: false,
        message: `حساب این راننده ${minutes} دقیقه قفل است. بعد از پایان قفل تلاش کنید.`,
        remainingLockMinutes: minutes,
      });
    }

    const outcome = await enqueueSingleDriver(req.user._id, driver);
    if (!outcome.queued) return res.status(409).json({ success: false, message: outcome.message });

    res.status(202).json({
      success: true,
      message: `«${driverFullName(driver)}» ${outcome.message}`,
      driverId: String(driver._id),
      queue: getQueueState(req.user._id),
    });
  } catch (error) {
    console.error('Submit Driver Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/waybill/auto/start ───────────
router.post('/auto/start', authMiddleware, async (req, res) => {
  try {
    const parsed = autoStartSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: 'پارامترهای ارسال خودکار نامعتبر است.' });
    }

    const outcome = await startAutoQueue(req.user._id, parsed.data);
    if (!outcome.started) {
      return res.status(409).json({ success: false, message: outcome.message, queue: getQueueState(req.user._id) });
    }

    res.json({ success: true, message: outcome.message, queue: getQueueState(req.user._id) });
  } catch (error) {
    console.error('Auto Start Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── POST /api/waybill/auto/stop ───────────
router.post('/auto/stop', authMiddleware, async (req, res) => {
  try {
    const outcome = await stopQueue(req.user._id);
    res.json({ success: true, message: outcome.message, queue: getQueueState(req.user._id) });
  } catch (error) {
    console.error('Auto Stop Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/waybill/queue ───────────
router.get('/queue', authMiddleware, async (req, res) => {
  try {
    await resetQueueIfIdle(req.user._id);
    res.json({ success: true, queue: getQueueState(req.user._id) });
  } catch (error) {
    console.error('Queue State Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/waybill/status/:driverId ───────────
router.get('/status/:driverId', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    const driver = await getDriverByIdSafe(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    res.json({ success: true, driver });
  } catch (error) {
    console.error('Driver Status Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// ─────────── GET /api/waybill/logs ───────────
router.get('/logs', authMiddleware, async (req, res) => {
  try {
    const parsed = logsQuerySchema.safeParse(req.query);
    if (!parsed.success) return res.status(400).json({ success: false, message: 'پارامترها نامعتبر است.' });
    const logs = await getSubmissionLogs(req.user._id, parsed.data);
    res.json({ success: true, logs });
  } catch (error) {
    console.error('Logs Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;