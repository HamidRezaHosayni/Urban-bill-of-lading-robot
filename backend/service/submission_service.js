import { registerInitial } from '../modules/barname-bot/index.js';

import { SubmissionLogModel } from '../model/submissionLogModel.js';
import { applySubmissionPatch } from './driver_service.js';
import {
  buildBotPayload,
  mapBotResultToPatch,
  isCriticalResult,
  driverFullName,
} from '../route/waybill/function.js';

export const submitDriverToBot = async (driverDoc, mode = 'manual') => {
  const payload = buildBotPayload(driverDoc);

  let result;
  try {
    result = await registerInitial(payload);
  } catch (error) {
    result = {
      success: false,
      error: { stage: 'unexpected', message: error?.message || 'خطای غیرمنتظره در اجرای ربات' },
    };
  }

  const patch = mapBotResultToPatch(result, mode);
  await applySubmissionPatch(driverDoc._id, patch);

  const ok = Boolean(result?.success);
  const stage = ok ? 'success' : result?.error?.stage || 'unexpected';
  const message = ok ? result?.message || 'ثبت اولیه موفق بود.' : result?.error?.message || 'خطا';

  await SubmissionLogModel.create({
    userId: driverDoc.userId,
    driverId: driverDoc._id,
    driverName: driverFullName(driverDoc),
    nationalCode: driverDoc.nationalCode,
    mode,
    ok,
    stage,
    status: patch.botStatus,
    message,
    documentId: patch.documentId ?? null,
    meta: ok ? result.data : result?.error ?? null,
  });

  return {
    ok,
    stage,
    status: patch.botStatus,
    message,
    documentId: patch.documentId ?? null,
    critical: isCriticalResult(patch, result),
  };
};

export const getSubmissionLogs = async (userId, { driverId, limit = 30 } = {}) => {
  const filter = { userId };
  if (driverId) filter.driverId = driverId;
  return await SubmissionLogModel.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
};