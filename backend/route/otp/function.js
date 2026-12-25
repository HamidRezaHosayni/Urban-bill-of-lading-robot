import { z } from 'zod';
import { tehranDayKey } from '../../service/driver_service.js';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه نامعتبر است');

export const verifySchema = z.object({
  code: z.string().trim().regex(/^\d{4,8}$/, 'کد باید بین ۴ تا ۸ رقم باشد'),
  force: z.boolean().optional().default(false),
});

export const settingsSchema = z.object({
  autoFetch: z.boolean().optional(),
  provider: z.enum(['url', 'soap']).optional(),
});

export const serverMessageOf = (err) => {
  const sr = err?.serverResponse;
  if (!sr) return err?.message || '';
  if (typeof sr === 'string') return sr.slice(0, 600);
  return sr?.data?.resultMessage || sr?.resultMessage || sr?.message || JSON.stringify(sr).slice(0, 600);
};

export const mapVerifyResultToPatch = (result, source) => {
  const now = new Date();
  const base = { otpSource: source, lastWarning: null };

  if (result?.success) {
    const lockMin = Number(result.data?.postSuccessLockMinutes ?? result.data?.lockDuration) || 0;
    return {
      ...base,
      botStatus: 'success',
      isActive: true,
      isOtpNeeded: true,
      trackingCode: result.data?.trackingCode || null,
      sentAt: now,
      otpVerifiedAt: now,
      otpExpiresAt: null,
      otpSubmittedDocId: null,
      lockedUntil: lockMin > 0 ? new Date(now.getTime() + lockMin * 60000) : null,
      lockReason: lockMin > 0 ? 'post_success' : null,
      lastStage: 'otp_verified',
      lastError: null,
      otpWrongCount: 0,
      manualOnly: false,
      otpFailureCount: 0,
      otpFailureDay: tehranDayKey(),
    };
  }

  const err = result?.error ?? {};
  const stage = err.stage || 'unexpected';
  const patch = { ...base, lastStage: stage, lastError: err.message || 'خطای نامشخص' };

  switch (stage) {
    case 'otp_wrong':
      return { ...patch, botStatus: 'blocked', isActive: false, otpWrongCount: Number(err.otpWrongCount) || 1, lockedUntil: null, lockReason: 'otp_wrong' };
    case 'otp_wrong_blocked':
      return { ...patch, botStatus: 'blocked', isActive: false, otpWrongCount: Number(err.otpWrongCount) || 2, lockedUntil: err.blockedUntil ? new Date(err.blockedUntil) : new Date(now.getTime() + 10 * 3600000), lockReason: 'otp_wrong_twice' };
    case 'daily_otp_limit':
      return { ...patch, botStatus: 'blocked', isActive: false, lockedUntil: null, lockReason: 'daily_otp_limit' };
    case 'blocked':
      return { ...patch, botStatus: 'blocked', isActive: false, lockedUntil: err.blockedUntil ? new Date(err.blockedUntil) : null, lockReason: err.blockReason || 'site_blocked' };
    case 'otp_expired':
      return { ...patch, botStatus: 'pending', otpRequestedAt: null, otpExpiresAt: null, otpSubmittedDocId: null };
    case 'not_found':
      return { ...patch, botStatus: 'failed', documentId: null, otpRequestedAt: null, otpExpiresAt: null, otpSubmittedDocId: null };
    default:
      return { ...patch, botStatus: 'awaiting_otp' };
  }
};