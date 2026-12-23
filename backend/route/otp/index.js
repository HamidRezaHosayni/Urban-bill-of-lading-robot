import express from 'express';
import { objectIdSchema, verifySchema, settingsSchema } from './function.js';
import {
  verifyDriverOtp, getOtpSettings, setOtpSettings, otpTick, getRecentInbox,
  fetchInbox, ingestMessages, driverCandidates, driverSession, normalizeMobile, extractOtpCode,
} from '../../service/otp_service.js';
import { trace } from '../../service/otp_trace.js';
import { getDriverById } from '../../service/driver_service.js';
import { DriverModel } from '../../model/driverModel.js';
import { authMiddleware } from '../../middleware/authMiddleware.js';

const router = express.Router();
const owns = (d, u) => String(d.userId) === String(u._id) || u.role === 'admin';

// GET /api/otp/settings
router.get('/settings', authMiddleware, (req, res) => res.json({ success: true, settings: getOtpSettings() }));

// POST /api/otp/settings
router.post('/settings', authMiddleware, async (req, res) => {
  const p = settingsSchema.safeParse(req.body ?? {});
  if (!p.success) return res.status(400).json({ success: false, message: p.error?.issues?.[0]?.message || 'ورودی نامعتبر' });
  const settings = setOtpSettings(p.data);
  await trace({ stage: 'api.settings', message: 'تنظیمات به‌روزرسانی شد', meta: { userId: String(req.user._id), ...settings } });
  res.json({ success: true, settings });
});

// POST /api/otp/test-panel  (دریافت + ذخیره، بدون ارسال کد)
router.post('/test-panel', authMiddleware, async (req, res) => {
  const inbox = await fetchInbox();
  const added = inbox.ok ? await ingestMessages(inbox.messages, getOtpSettings().provider) : 0;
  res.json({
    success: inbox.ok, reason: inbox.reason || null, added,
    count: inbox.messages.length,
    items: inbox.messages.slice(-20).map((m) => ({ unicid: m.unicid, from: m.from, at: m.receivedAt, text: m.text, code: extractOtpCode(m.text) })),
  });
});

// POST /api/otp/tick
router.post('/tick', authMiddleware, async (req, res) => {
  await trace({ stage: 'api.tick', message: 'بررسی دستی پنل', meta: { userId: String(req.user._id) } });
  const result = await otpTick();
  res.json({ success: true, result });
});

// POST /api/otp/verify/:driverId
router.post('/verify/:driverId', authMiddleware, async (req, res) => {
  try {
    const idc = objectIdSchema.safeParse(req.params.driverId);
    if (!idc.success) return res.status(400).json({ success: false, message: 'شناسه نامعتبر است.' });
    const p = verifySchema.safeParse(req.body ?? {});
    if (!p.success) return res.status(400).json({ success: false, message: p.error?.issues?.[0]?.message || 'کد نامعتبر' });

    const driver = await getDriverById(idc.data, req.user._id);
    if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
    if (!owns(driver, req.user)) return res.status(403).json({ success: false, message: 'دسترسی ندارید.' });

    await trace({ stage: 'api.manual_verify', driverId: idc.data, message: `درخواست دستی کد ${p.data.code}`, meta: { userId: String(req.user._id), force: p.data.force } });

    const out = await verifyDriverOtp({ driverId: idc.data, code: p.data.code, source: 'manual', actor: req.user, force: p.data.force });
    if (!out.success) {
      return res.status(out.needForce ? 409 : 409).json({
        success: false, message: out.message, stage: out.stage,
        serverMessage: out.serverMessage, deactivated: out.deactivated, needForce: Boolean(out.needForce),
      });
    }
    res.json({ success: true, message: out.message, trackingCode: out.trackingCode });
  } catch (e) {
    await trace({ stage: 'api.manual_verify.error', level: 'error', message: e.message });
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

// POST /api/otp/unlock/:driverId  (بازکردن قفل تلاش برای ارسال دستی مجدد)
router.post('/unlock/:driverId', authMiddleware, async (req, res) => {
  const driver = await getDriverById(req.params.driverId, req.user._id);
  if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
  await DriverModel.findByIdAndUpdate(driver._id, { $set: { otpSubmittedDocId: null, otpAutoDocId: null } });
  await trace({ stage: 'api.unlock', driverId: driver._id, documentId: driver.documentId, message: 'قفل تلاش باز شد' });
  res.json({ success: true, message: 'قفل تلاش باز شد؛ اکنون می‌توانید کد را دستی وارد کنید.' });
});

// GET /api/otp/inbox
router.get('/inbox', authMiddleware, async (req, res) => res.json({ success: true, items: await getRecentInbox(40) }));

// GET /api/otp/diagnose/:driverId  ← همه‌چیز در یک درخواست
router.get('/diagnose/:driverId', authMiddleware, async (req, res) => {
  const driver = await DriverModel.findById(req.params.driverId).select('-password').lean();
  if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
  const [session, candidates] = await Promise.all([driverSession(driver.nationalCode), driverCandidates(driver)]);
  const payload = {
    success: true, now: new Date().toISOString(), settings: getOtpSettings(),
    driver: {
      botStatus: driver.botStatus, isActive: driver.isActive, documentId: driver.documentId,
      isOtpNeeded: driver.isOtpNeeded, otpRequestedAt: driver.otpRequestedAt, otpExpiresAt: driver.otpExpiresAt,
      otpDetectedCode: driver.otpDetectedCode, otpSubmittedDocId: driver.otpSubmittedDocId, otpAutoDocId: driver.otpAutoDocId,
      otpVerifiedAt: driver.otpVerifiedAt, trackingCode: driver.trackingCode,
      lastStage: driver.lastStage, lastError: driver.lastError, lockReason: driver.lockReason, lockedUntil: driver.lockedUntil,
      driverMobile: driver.barnameData?.driverMobile, normalizedMobile: normalizeMobile(driver.barnameData?.driverMobile),
      counters: { req: driver.otpReqCount, unfulfilled: driver.otpUnfulfilledToday, wrong: driver.otpWrongToday, day: driver.otpRequestDay },
    },
    session,
    candidates: candidates.map((c) => ({ unicid: c.unicid, from: c.from, at: c.receivedAt, code: c.code, attempted: c.attempted, status: c.status, text: c.text.slice(0, 60) })),
  };
  await trace({ stage: 'api.diagnose', driverId: driver._id, documentId: driver.documentId, message: 'عیب‌یابی', meta: payload });
  res.json(payload);
});

// POST /api/otp/repair/:driverId
router.post('/repair/:driverId', authMiddleware, async (req, res) => {
  const driver = await DriverModel.findById(req.params.driverId);
  if (!driver) return res.status(404).json({ success: false, message: 'راننده یافت نشد.' });
  const { record } = await driverSession(driver.nationalCode);
  if (!record || record.status !== 'pending_otp' || !record.otpSentAt) {
    return res.status(409).json({ success: false, message: 'رکورد pending_otp در Redis نیست؛ ثبت اولیه باید دوباره انجام شود.' });
  }
  const sentAt = Number(record.otpSentAt);
  const expiresAt = new Date(sentAt + 5 * 60000);
  if (expiresAt <= new Date()) return res.status(409).json({ success: false, message: 'مهلت این سند تمام شده است.' });
  const updated = await DriverModel.findByIdAndUpdate(driver._id, { $set: {
    botStatus: 'awaiting_otp', isActive: true, isOtpNeeded: true, documentId: String(record.documentId),
    otpRequestedAt: new Date(sentAt), otpExpiresAt: expiresAt, otpSubmittedDocId: null, otpAutoDocId: null,
    lockedUntil: null, lockReason: null, lastStage: 'repaired', lastError: null,
  } }, { returnDocument: 'after' }).select('-password');
  await trace({ stage: 'api.repair', driverId: driver._id, documentId: record.documentId, message: 'وضعیت ترمیم شد' });
  res.json({ success: true, message: 'وضعیت ترمیم شد.', driver: updated });
});

export default router;