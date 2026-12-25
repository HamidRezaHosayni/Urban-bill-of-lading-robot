import mongoose from 'mongoose';
import { registerInitial } from '../modules/barname-bot/index.js';
import { SubmissionLogModel } from '../model/submissionLogModel.js';
import {
  applySubmissionPatch, bumpOtpRequest, resetOtpUnfulfilled, startTrip, incrementDailySend,
} from './driver_service.js';

import {
  buildBotPayload, mapBotResultToPatch, isCriticalResult, driverFullName,
} from '../route/waybill/function.js';
import { requestImmediateTick } from './otp_service.js';
import { logSuccess, logError, logWarning } from './logger_service.js';

const TAG = '📤[SUBMIT]';
const clog = (s, d) => console.log(`${TAG} ${new Date().toISOString()} ▸ ${s}`, d ?? '');
const cerr = (s, d) => console.error(`${TAG} ${new Date().toISOString()} ✖ ${s}`, d ?? '');

export const submitDriverToBot = async (driverDoc, mode = 'manual') => {
  const payload = buildBotPayload(driverDoc);
  const name = driverFullName(driverDoc);

  clog('stage1_start', { driverId: String(driverDoc._id), name, nationalCode: driverDoc.nationalCode, mode });

  let result;
  try {
    result = await registerInitial(payload);
  } catch (error) {
    cerr('stage1_exception', { driverId: String(driverDoc._id), message: error.message });
    result = {
      success: false,
      error: { stage: 'unexpected', message: error?.message || 'خطا در اجرای ربات', retryable: true, ambiguous: false },
    };
  }

  const patch = mapBotResultToPatch(result, mode);
  await applySubmissionPatch(driverDoc._id, patch);
  // ❌ incrementDailySend حذف شد — فقط بعد از verifyOtp موفق صدا زده می‌شود

  const ok = Boolean(result?.success);
  const err = result?.error ?? {};
  const stage = ok ? 'success' : err.stage || 'unexpected';
  const message = ok ? result?.message || 'ثبت اولیه موفق بود.' : err.message || 'خطا';
  const otpRequested = ok && result.data?.isOtpNeeded !== false;

  // ─── ریست otpUnfulfilledToday بعد از ثبت اولیه موفق ───
  if (ok) {
    await resetOtpUnfulfilled(driverDoc._id).catch((e) => cerr('resetOtpUnfulfilled_failed', { message: e.message }));
  }

  if (otpRequested) {
    requestImmediateTick(`stage1:${driverDoc.nationalCode}`);
    await bumpOtpRequest(driverDoc._id).catch((e) => cerr('bumpOtpRequest_failed', { message: e.message }));
  }

  clog('stage1_result', {
    driverId: String(driverDoc._id), ok, stage,
    botStatus: patch.botStatus,
    isOtpNeeded: result?.data?.isOtpNeeded ?? null,
    documentId: patch.documentId ?? null,
    otpExpiresAt: patch.otpExpiresAt ?? null,
    trackingCode: patch.trackingCode ?? null,
    message,
  });

  await SubmissionLogModel.create({
    userId: driverDoc.userId, driverId: driverDoc._id,
    driverName: name, nationalCode: driverDoc.nationalCode,
    mode, ok, stage, status: patch.botStatus, message,
    documentId: patch.documentId ?? null,
    trackingCode: patch.trackingCode ?? null,
    meta: ok ? result.data : err,
  });

  if (ok && !otpRequested) {
    await incrementDailySend(driverDoc._id).catch((e) => cerr('incrementDailySend_failed', { message: e.message }));
    await startTrip(driverDoc._id).catch((e) => cerr('startTrip_failed', { message: e.message }));
    
    await logSuccess({
      module: 'bot', action: 'registered_without_otp', userId: driverDoc.userId,
      message: `بارنامه «${name}» بدون نیاز به کد پیامکی نهایی شد. کد رهگیری: ${patch.trackingCode || 'دریافت نشد'}`,
      meta: { driverId: String(driverDoc._id), documentId: patch.documentId, mode },
    });
  } 
  
  else if (ok) {
    await logSuccess({
      module: 'bot', action: 'stage1_registered', userId: driverDoc.userId,
      message: `ثبت اولیه «${name}» موفق بود؛ در انتظار کد پیامکی. شناسه سند: ${patch.documentId}`,
      meta: { driverId: String(driverDoc._id), documentId: patch.documentId, mode, otpExpiresAt: patch.otpExpiresAt },
    });
  } else {
    const sysMsg = err.serverResponse
      ? (typeof err.serverResponse === 'string' ? err.serverResponse.slice(0, 400)
          : err.serverResponse?.data?.resultMessage || err.serverResponse?.resultMessage || '')
      : '';
    if (patch.isActive === false || patch.botStatus === 'blocked') {
      await logError({
        module: 'bot', action: 'stage1_blocked', userId: driverDoc.userId,
        message: `«${name}» مسدود/غیرفعال شد [${stage}] — ${message}${sysMsg ? ` | پیام سامانه: ${sysMsg}` : ''}`,
        meta: { driverId: String(driverDoc._id), stage, botError: err, mode },
      });
    } else {
      await logWarning({
        module: 'bot', action: 'stage1_failed', userId: driverDoc.userId,
        message: `ثبت اولیه «${name}» ناموفق [${stage}] — ${message}${sysMsg ? ` | پیام سامانه: ${sysMsg}` : ''}`,
        meta: { driverId: String(driverDoc._id), stage, botError: err, mode },
      });
    }
  }

  return {
    ok, stage, status: patch.botStatus, message,
    documentId: patch.documentId ?? null,
    trackingCode: patch.trackingCode ?? null,
    retryable: Boolean(err.retryable),
    ambiguous: Boolean(err.ambiguous),
    critical: isCriticalResult(patch),
  };
};

export const getSubmissionLogs = async (userId, { driverId, limit = 30 } = {}) => {
  const f = { userId };
  if (driverId) f.driverId = driverId;
  return await SubmissionLogModel.find(f).sort({ createdAt: -1 }).limit(limit).lean();
};

export const getSubmissionStatsForDrivers = async (userId, driverIds = []) => {
  if (!driverIds.length) return {};
  const ids = driverIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const rows = await SubmissionLogModel.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(String(userId)), driverId: { $in: ids } } },
    { $sort: { createdAt: 1 } },
    { $group: {
      _id: '$driverId',
      total: { $sum: 1 },
      success: { $sum: { $cond: ['$ok', 1, 0] } },
      failed: { $sum: { $cond: ['$ok', 0, 1] } },
      issued: { $sum: { $cond: [{ $ne: ['$documentId', null] }, 1, 0] } },
      awaiting: { $sum: { $cond: [{ $eq: ['$status', 'awaiting_otp'] }, 1, 0] } },
      blocked: { $sum: { $cond: [{ $eq: ['$status', 'blocked'] }, 1, 0] } },
      locked: { $sum: { $cond: [{ $eq: ['$status', 'locked'] }, 1, 0] } },
      auto: { $sum: { $cond: [{ $eq: ['$mode', 'auto'] }, 1, 0] } },
      manual: { $sum: { $cond: [{ $eq: ['$mode', 'manual'] }, 1, 0] } },
      lastAttemptAt: { $last: '$createdAt' },
      lastOk: { $last: '$ok' },
      lastMessage: { $last: '$message' },
    } },
  ]);
  const map = {};
  for (const r of rows) {
    map[String(r._id)] = {
      total: r.total, success: r.success, failed: r.failed, issued: r.issued,
      awaiting: r.awaiting, blocked: r.blocked, locked: r.locked,
      auto: r.auto, manual: r.manual,
      successRate: r.total ? Math.round((r.success / r.total) * 100) : 0,
      lastAttemptAt: r.lastAttemptAt ? new Date(r.lastAttemptAt).toISOString() : null,
      lastOk: Boolean(r.lastOk), lastMessage: r.lastMessage || '',
      otpUnfulfilled: 0, otpWrong: 0,
    };
  }
  return map;
};