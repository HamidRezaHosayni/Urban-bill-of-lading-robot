import express from 'express';
import { objectIdSchema, autoStartSchema, logsQuerySchema, driverFullName } from './function.js';
import { getDriverById, getDriverByIdSafe, runSubmissionMaintenance } from '../../service/driver_service.js';
import {
  startAutoQueue, stopQueue, enqueueSingleDriver, getQueueState, resetQueueIfIdle,
} from '../../service/submission_queue.js';
import { getSubmissionLogs } from '../../service/submission_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';
import { getGroupById } from '../../service/driver_group_service.js';


const router = express.Router();

router.post('/submit/:driverId', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    await runSubmissionMaintenance(req.user._id);
    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    if (!driver.isActive) {
      return res.status(403).json({
        success: false,
        message: 'این راننده غیرفعال است. ابتدا او را فعال کنید.',
      });
    }

    if (driver.botStatus === 'success') {
      return res.status(409).json({ success: false, message: 'بارنامه قبلاً ثبت نهایی شده است.' });
    }
    if (['queued', 'running'].includes(driver.botStatus)) {
      return res.status(409).json({ success: false, message: 'این راننده در صف یا در حال ارسال است.' });
    }

    // کد OTP هنوز معتبر → درخواست جدید سهمیه را می‌سوزاند
    if (driver.botStatus === 'awaiting_otp' && driver.otpExpiresAt) {
      const sec = Math.max(0, Math.ceil((new Date(driver.otpExpiresAt) - Date.now()) / 1000));
      if (sec > 0) {
        return res.status(409).json({
          success: false,
          message: `کد پیامکی هنوز ${Math.ceil(sec / 60)} دقیقه معتبر است. همان کد را وارد کنید.`,
          remainingOtpSeconds: sec, documentId: driver.documentId,
        });
      }
    }

    // مسدودی / قفل واقعی سایت
    if (driver.lockedUntil && new Date(driver.lockedUntil) > new Date()) {
      const sec = Math.ceil((new Date(driver.lockedUntil) - Date.now()) / 1000);
      const isBlock = driver.botStatus === 'blocked';
      return res.status(423).json({
        success: false,
        message: isBlock
          ? `حساب مسدود است؛ ${Math.ceil(sec / 3600)} ساعت دیگر آزاد می‌شود.`
          : `${Math.ceil(sec / 60)} دقیقه تا امکان درخواست بعدی.`,
        remainingSeconds: sec, lockedUntil: driver.lockedUntil,
      });
    }

    // سقف ۳ درخواست بی‌پاسخ در روز
    if (driver.otpRequestsToday >= driver.otpDailyLimit) {
      return res.status(429).json({
        success: false,
        message: `امروز ${driver.otpRequestsToday} بار کد گرفتید و وارد نکردید. درخواست بعدی حساب را ۱۰ ساعت مسدود می‌کند؛ تا فردا صبر کنید.`,
        otpRequestsToday: driver.otpRequestsToday, otpDailyLimit: driver.otpDailyLimit,
      });
    }

    const daily = checkDailySendLimit(driver);
    if (!daily.allowed) {
      return res.status(429).json({
        success: false,
        message: `سقف ارسال روزانه این راننده (${daily.limit} بار) پر شده است. از تنظیمات بالا سقف را افزایش دهید یا آمار را صفر کنید.`,
        dailySendLimit: daily.limit,
        dailySendCount: daily.count,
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
    console.error('Submit Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

router.post('/auto/start', authMiddleware, async (req, res) => {
  try {
    const parsed = autoStartSchema.safeParse(req.body ?? {});
    if (!parsed.success) return res.status(400).json({ success: false, message: 'پارامترها نامعتبر است.' });

    let groupName = null;
    if (parsed.data.groupId) {
      const group = await getGroupById(parsed.data.groupId, req.user._id);
      if (!group) return res.status(404).json({ success: false, message: 'گروه انتخاب‌شده یافت نشد.' });
      groupName = group.name;
    }

    const outcome = await startAutoQueue(req.user._id, { ...parsed.data, groupName });
    if (!outcome.started) {
      return res.status(409).json({ success: false, message: outcome.message, queue: getQueueState(req.user._id) });
    }
    res.json({ success: true, message: outcome.message, queue: getQueueState(req.user._id) });
  } catch (error) {
    console.error('Auto Start Error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

router.post('/auto/stop', authMiddleware, async (req, res) => {
  try {
    const o = await stopQueue(req.user._id);
    res.json({ success: true, message: o.message, queue: getQueueState(req.user._id) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

router.get('/queue', authMiddleware, async (req, res) => {
  try {
    await resetQueueIfIdle(req.user._id);
    res.json({ success: true, queue: getQueueState(req.user._id) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

router.get('/status/:driverId', authMiddleware, async (req, res) => {
  try {
    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    await runSubmissionMaintenance(req.user._id);
    const driver = await getDriverByIdSafe(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    res.json({ success: true, driver });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

router.get('/logs', authMiddleware, async (req, res) => {
  try {
    const p = logsQuerySchema.safeParse(req.query);
    if (!p.success) return res.status(400).json({ success: false, message: 'پارامترها نامعتبر است.' });
    res.json({ success: true, logs: await getSubmissionLogs(req.user._id, p.data) });
  } catch (error) {
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;