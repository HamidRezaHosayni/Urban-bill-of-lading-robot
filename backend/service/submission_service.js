import { registerInitial } from '../modules/barname-bot/index.js';
import { SubmissionLogModel } from '../model/submissionLogModel.js';
import { applySubmissionPatch, incrementDailySend } from './driver_service.js';
import { buildBotPayload, mapBotResultToPatch, isCriticalResult, driverFullName } from '../route/waybill/function.js';



export const submitDriverToBot = async (driverDoc, mode = 'manual') => {
  const payload = buildBotPayload(driverDoc);

  let result;
  try {
    result = await registerInitial(payload);
  } catch (error) {
    result = {
      success: false,
      error: { stage: 'unexpected', message: error?.message || 'خطا در اجرای ربات', retryable: true, ambiguous: false },
    };
  }

  const patch = mapBotResultToPatch(result, mode);
   await applySubmissionPatch(driverDoc._id, patch);
   await incrementDailySend(driverDoc._id).catch(() => {}); 
   

  const ok = Boolean(result?.success);
  const err = result?.error ?? {};
  const stage = ok ? 'success' : err.stage || 'unexpected';
  const message = ok ? result?.message || 'ثبت اولیه موفق بود.' : err.message || 'خطا';

  await SubmissionLogModel.create({
    userId: driverDoc.userId, driverId: driverDoc._id,
    driverName: driverFullName(driverDoc), nationalCode: driverDoc.nationalCode,
    mode, ok, stage, status: patch.botStatus, message,
    documentId: patch.documentId ?? null, meta: ok ? result.data : err,
  });

  return {
    ok, stage, status: patch.botStatus, message,
    documentId: patch.documentId ?? null,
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