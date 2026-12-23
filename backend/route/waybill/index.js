import express from 'express';
import { objectIdSchema, autoStartSchema, logsQuerySchema, driverFullName } from './function.js';

import {
  getDriverById, getDriverByIdSafe, runSubmissionMaintenance,
  checkDailySendLimit, dailySendGuard, otpGuard, blockDriver,
  OTP_MAX_UNFULFILLED, OTP_MAX_WRONG,
} from '../../service/driver_service.js';

import {
  startAutoQueue, stopQueue, enqueueSingleDriver, getQueueState, resetQueueIfIdle,
} from '../../service/submission_queue.js';
import { getSubmissionLogs } from '../../service/submission_service.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';
import { getGroupById } from '../../service/driver_group_service.js';
import { logInfo, logWarning } from '../../service/logger_service.js';

const router = express.Router();

router.post('/submit/:driverId', authMiddleware, async (req, res) => {
  try {
    logInfo(`درخواست ارسال برای راننده ${req.params.driverId}`, {
      driverId: req.params.driverId,
      userId: String(req.user._id),
    });

    const idCheck = objectIdSchema.safeParse(req.params.driverId);
    if (!idCheck.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });

    await runSubmissionMaintenance(req.user._id);
    const driver = await getDriverById(idCheck.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });

    logInfo(`راننده ${driver.nationalCode} پیدا شد`, {
      driverId: String(driver._id),
      botStatus: driver.botStatus,
      isActive: driver.isActive,
      manualOnly: driver.manualOnly,
      dailySendCount: driver.dailySendCount,
      dailySendLimit: driver.dailySendLimit,
    });

    // ─── گاردهای وضعیت ───
    if (!driver.isActive) {
      return res.status(403).json({ success: false, message: 'این راننده غیرفعال است. ابتدا او را فعال کنید.' });
    }

    if (driver.botStatus === 'success') {
      return res.status(409).json({ success: false, message: 'بارنامه قبلاً ثبت نهایی شده است.' });
    }
    if (['queued', 'running', 'verifying'].includes(driver.botStatus)) {
      return res.status(409).json({ success: false, message: 'این راننده در صف یا در حال پردازش است.' });
    }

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

    // ─── گارد OTP (فقط unfulfilled و wrong — requests برای ارسال دستی نادیده گرفته می‌شود) ───
    const g = otpGuard(driver);
    if (g.counters.unfulfilled >= OTP_MAX_UNFULFILLED) {
      await blockDriver(driver._id, { reason: 'otp_unfulfilled_limit', message: g.reason });
      return res.status(429).json({ success: false, message: g.reason, counters: g.counters, needsActivation: true });
    }
    if (g.counters.wrong >= OTP_MAX_WRONG) {
      await blockDriver(driver._id, { reason: 'otp_wrong_twice', message: g.reason });
      return res.status(429).json({ success: false, message: g.reason, counters: g.counters, needsActivation: true });
    }

    // ─── گارد manualOnly (فقط برای ارسال خودکار) ───
    const isManualSubmit = req.body?.mode === 'manual';
    if (!isManualSubmit && driver.manualOnly) {
      return res.status(403).json({
        success: false,
        message: 'این راننده در حالت فقط دستی است. باید از طریق دکمه ارسال دستی ثبت شود.',
      });
    }

        // ─── گارد سقف ارسال روزانه ───
    const daily = dailySendGuard(driver);
    if (!daily.allowed) {
      return res.status(429).json({
        success: false,
        message: daily.message,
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
      otpWarning: g.reason,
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
    res.json({ success: true, driver, otpGuard: otpGuard(driver) });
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