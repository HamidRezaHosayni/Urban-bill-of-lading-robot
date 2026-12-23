import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه راننده نامعتبر است');

export const autoStartSchema = z.object({
  gapSeconds: z.coerce.number().min(2).max(120).optional().default(5),
  includeFailed: z.boolean().optional().default(true),
  driverIds: z.array(objectIdSchema).optional(),
  groupId: objectIdSchema.optional().nullable(),
  alwaysOn: z.boolean().optional().default(true),  // ← تغییر از false به true
});

export const logsQuerySchema = z.object({
  driverId: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

export const DAILY_OTP_LIMIT = 2;
export const CIRCUIT_THRESHOLD = 3;
export const CIRCUIT_PAUSE_MS = 2 * 60 * 1000;

export const centerOfCoordinates = (coords = []) => {
  const pts = (Array.isArray(coords) ? coords : [])
    .filter((c) => Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lng)));
  if (!pts.length) return { lat: '0', lng: '0' };
  const s = pts.reduce((a, c) => ({ lat: a.lat + Number(c.lat), lng: a.lng + Number(c.lng) }), { lat: 0, lng: 0 });
  return { lat: (s.lat / pts.length).toFixed(7), lng: (s.lng / pts.length).toFixed(7) };
};

const plain = (d) => (d?.toObject ? d.toObject() : d ?? {});

export const buildBotPayload = (driverDoc) => {
  const driver = plain(driverDoc);
  const b = plain(driver.barnameData);
  const src = plain(b.source), dst = plain(b.destination);
  const s = centerOfCoordinates(src.coordinates), d = centerOfCoordinates(dst.coordinates);

  return {
    nationalCode: driver.nationalCode,
    password: driver.password,
    barnameData: {
      senderFirstName: b.senderFirstName, senderLastName: b.senderLastName,
      senderMobile: b.senderMobile, senderNationalCode: b.senderNationalCode,
      senderTelNumber: b.senderTelNumber, senderPostalCode: b.senderPostalCode,
      receiverFirstName: b.receiverFirstName, receiverLastName: b.receiverLastName,
      receiverMobile: b.receiverMobile, receiverNationalCode: b.receiverNationalCode,
      receiverTelNumber: b.receiverTelNumber, receiverPostalCode: b.receiverPostalCode,
      driverNationalCode: b.driverNationalCode,
      sourceAddress: src.address, sourceCityName: src.cityName,
      sourceCityId: Number(src.cityId) || 0,
      sourceLatM: s.lat, sourceLonM: s.lng, sourcePostalCode: src.postalCode,
      DestinationAddress: dst.address, DestinationCityName: dst.cityName,
      destCityId: Number(dst.cityId) || 0,
      destLatM: d.lat, destLonM: d.lng, DestinationPostalCode: dst.postalCode,
      t1: b.t1, t2: b.t2, t3: b.t3, t4: b.t4, truckId: Number(b.t1) || 0,  // truckId = t1      rent: b.rent, preRent: b.preRent ?? '0', postRent: b.postRent, value: b.value,
      SendSMS: b.SendSMS !== false,
      IsCompanySender: b.IsCompanySender === true,
      IsCompanyReceiver: b.IsCompanyReceiver === true,
      loadList: (b.loadList ?? []).map((it, i) => ({
        ID: String(it.ID || i + 1), ProductId: String(it.ProductId),
        Wheight: String(it.Wheight), PackTypeId: String(it.PackTypeId),
        Description: it.Description ?? '', BoxNum: String(it.BoxNum || '1'), Name: it.Name,
      })),
    },
  };
};

const minsFromNow = (m) => new Date(Date.now() + (Number(m) || 0) * 60000);

// ═══════════════════════════════════════════════
// نگاشت نتیجه ربات — بدون cooldown برای خطاهای فنی
// ═══════════════════════════════════════════════
export const mapBotResultToPatch = (result, mode) => {
  const now = new Date();
  const q = result?.data ?? result?.error ?? {};
  const base = {
    submissionMode: mode,
    lastAttemptAt: now,
    lastError: null, lastWarning: null, lastStage: null,
    lockedUntil: null, lockReason: null,
    otpWrongCount: Number(q.otpWrongCount) || 0,
    quotaResetAt: q.quotaResetAt ? new Date(q.quotaResetAt) : null,
  };


   if (result?.success) {
    if (result.data?.isOtpNeeded === false) {
      return { ...base, botStatus: 'success', isActive: true, isOtpNeeded: false,
        documentId: String(result.data.documentId), trackingCode: result.data.trackingCode || null,
        sentAt: now, otpVerifiedAt: now, otpRequestedAt: null, otpExpiresAt: null,
        otpSubmittedDocId: null, lastStage: 'registered_without_otp' };
    }
    return { ...base, botStatus: 'awaiting_otp', isOtpNeeded: true,
      documentId: String(result.data.documentId), otpRequestedAt: now,
      otpExpiresAt: minsFromNow(result.data.otpValidityMinutes || 5),
      otpDetectedCode: null, otpSubmittedDocId: null, otpAutoDocId: null, lastStage: 'success' };
  }
  

  
  const err = result?.error ?? {};
  const stage = err.stage || 'unexpected';
  const patch = { ...base, lastStage: stage, lastError: err.message || 'خطای نامشخص' };

  switch (stage) {
    // ───── مسدودی واقعی: خودکار آزاد نمی‌شود + راننده غیرفعال می‌شود ─────
    case 'blocked':
    case 'daily_otp_limit':
    case 'otp_wrong_blocked':
      return {
        ...patch,
        botStatus: 'blocked',
        lockedUntil: err.blockedUntil ? new Date(err.blockedUntil) : minsFromNow(600),
        lockReason: err.blockReason || stage,
        isActive: false,   // ← تا فعال‌سازی دستی، غیرفعال می‌ماند
      };

    // ───── قفل موقت: خودکار آزاد می‌شود ─────
    case 'locked':
      return {
        ...patch,
        botStatus: 'locked',
        lockedUntil: err.lockedUntil ? new Date(err.lockedUntil) : minsFromNow(err.remainingLockMinutes || 15),
        lockReason: 'post_success',
      };

    case 'pending_otp':
      return {
        ...patch,
        botStatus: 'awaiting_otp',
        lastError: null,
        otpRequestedAt: now,
        otpExpiresAt: minsFromNow(err.remainingOtpMinutes || 5),
        documentId: err.documentId ? String(err.documentId) : undefined,
      };

    case 'otp_expired':
      return {
        ...patch, botStatus: 'pending', lastStage: 'otp_window_elapsed',
        otpRequestedAt: null, otpExpiresAt: null,
      };

    case 'otp_wrong':
      return {
        ...patch, botStatus: 'awaiting_otp', lastError: null,
        lastWarning: err.message,
        otpWrongCount: Number(err.otpWrongCount) || 1,
        otpExpiresAt: minsFromNow(err.remainingOtpMinutes || 5),
      };

    default:
      return {
        ...patch,
        botStatus: 'failed',
        lastWarning: err.ambiguous
          ? 'نتیجه ارسال نامشخص بود؛ ممکن است سندی ساخته شده باشد. می‌توانید دوباره تلاش کنید.'
          : null,
      };
  }
};

export const isCriticalResult = (patch) => patch.botStatus === 'blocked';

export const driverFullName = (driver) => {
  const b = plain(driver?.barnameData);
  return `${b.driverFirstName ?? ''} ${b.driverLastName ?? ''}`.trim() || 'راننده بدون نام';
};

export const STAGE_HINTS = {
  validation: 'اطلاعات بارنامه ناقص است؛ فرم را کامل کنید.',
  login_page: 'سامانه در دسترس نبود؛ می‌توانید فوراً دوباره تلاش کنید.',
  login: 'کد ملی یا رمز سامانه اشتباه است.',
  form_page: 'صفحه فرم لود نشد؛ می‌توانید دوباره تلاش کنید.',
  register: 'ثبت انجام نشد؛ می‌توانید دوباره تلاش کنید.',
  unexpected: 'خطای شبکه؛ می‌توانید دوباره تلاش کنید.',
  pending_otp: 'کد پیامکی قبلی هنوز معتبر است.',
  otp_expired: 'مهلت کد تمام شد؛ درخواست جدید بدهید.',
  otp_wrong: 'کد اشتباه بود؛ کد درست را وارد کنید.',
  daily_otp_limit: 'سقف ۳ درخواست کد امروز پر شده است.',
  otp_wrong_blocked: 'کد دو بار اشتباه وارد شد؛ ۱۰ ساعت مسدود.',
  blocked: 'حساب مسدود است.',
  locked: 'ثبت قبلی انجام شده؛ کمی صبر کنید.',
};