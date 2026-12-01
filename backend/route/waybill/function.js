import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[a-f\d]{24}$/i, 'شناسه راننده نامعتبر است');

export const autoStartSchema = z.object({
  gapSeconds: z.coerce.number().min(2).max(120).optional().default(5),
  includeFailed: z.boolean().optional().default(true),
  driverIds: z.array(objectIdSchema).optional(),
});

export const logsQuerySchema = z.object({
  driverId: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(100).optional().default(30),
});

// مرکز یک محدوده (چندضلعی/مستطیل/تک‌نقطه) → یک مختصات برای ربات
export const centerOfCoordinates = (coords = []) => {
  const points = (Array.isArray(coords) ? coords : []).filter(
    (c) => Number.isFinite(Number(c?.lat)) && Number.isFinite(Number(c?.lng))
  );
  if (!points.length) return { lat: '0', lng: '0' };
  const sum = points.reduce(
    (acc, c) => ({ lat: acc.lat + Number(c.lat), lng: acc.lng + Number(c.lng) }),
    { lat: 0, lng: 0 }
  );
  return {
    lat: (sum.lat / points.length).toFixed(7),
    lng: (sum.lng / points.length).toFixed(7),
  };
};

const plain = (doc) => (doc?.toObject ? doc.toObject() : doc ?? {});

export const buildBotPayload = (driverDoc) => {
  const driver = plain(driverDoc);
  const b = plain(driver.barnameData);
  const src = plain(b.source);
  const dst = plain(b.destination);
  const srcCenter = centerOfCoordinates(src.coordinates);
  const dstCenter = centerOfCoordinates(dst.coordinates);

  return {
    nationalCode: driver.nationalCode,
    password: driver.password,
    barnameData: {
      senderFirstName: b.senderFirstName,
      senderLastName: b.senderLastName,
      senderMobile: b.senderMobile,
      senderNationalCode: b.senderNationalCode,
      senderTelNumber: b.senderTelNumber,
      senderPostalCode: b.senderPostalCode,

      receiverFirstName: b.receiverFirstName,
      receiverLastName: b.receiverLastName,
      receiverMobile: b.receiverMobile,
      receiverNationalCode: b.receiverNationalCode,
      receiverTelNumber: b.receiverTelNumber,
      receiverPostalCode: b.receiverPostalCode,

      driverNationalCode: b.driverNationalCode,

      sourceAddress: src.address,
      sourceCityName: src.cityName,
      sourceCityId: Number(src.cityId) || 0,
      sourceLatM: srcCenter.lat,
      sourceLonM: srcCenter.lng,
      sourcePostalCode: src.postalCode,

      DestinationAddress: dst.address,
      DestinationCityName: dst.cityName,
      destCityId: Number(dst.cityId) || 0,
      destLatM: dstCenter.lat,
      destLonM: dstCenter.lng,
      DestinationPostalCode: dst.postalCode,

      t1: b.t1,
      t2: b.t2,
      t3: b.t3,
      t4: b.t4,
      truckId: Number(b.truckId) || 0,

      rent: b.rent,
      preRent: b.preRent ?? '0',
      postRent: b.postRent,
      value: b.value,

      SendSMS: b.SendSMS !== false,
      IsCompanySender: b.IsCompanySender === true,
      IsCompanyReceiver: b.IsCompanyReceiver === true,

      loadList: (b.loadList ?? []).map((item, i) => ({
        ID: String(item.ID || i + 1),
        ProductId: String(item.ProductId),
        Wheight: String(item.Wheight),
        PackTypeId: String(item.PackTypeId),
        Description: item.Description ?? '',
        BoxNum: String(item.BoxNum || '1'),
        Name: item.Name,
      })),
    },
  };
};

const minutesFromNow = (minutes) => new Date(Date.now() + (Number(minutes) || 0) * 60000);

// نگاشت خروجی ماژول ربات به فیلدهای دیتابیس
export const mapBotResultToPatch = (result, mode) => {
  const base = { submissionMode: mode, lastError: null, lastStage: null };

  if (result?.success) {
    const validity = Number(result.data?.otpValidityMinutes) || 5;
    return {
      ...base,
      botStatus: 'awaiting_otp',
      documentId: result.data?.documentId ? String(result.data.documentId) : null,
      otpRequestedAt: new Date(),
      otpExpiresAt: minutesFromNow(validity),
      lockedUntil: null,
      lockReason: null,
      lastStage: 'success',
    };
  }

  const err = result?.error ?? {};
  const stage = err.stage || 'unexpected';
  const message = err.message || 'خطای نامشخص در ماژول ربات';
  const patch = { ...base, lastStage: stage, lastError: message };

  switch (stage) {
    case 'locked':
      patch.botStatus = 'locked';
      patch.lockedUntil = minutesFromNow(err.remainingLockMinutes || 15);
      patch.lockReason = err.lockReason || 'locked';
      break;
    case 'otp_expired':
    case 'lock_expired':
      patch.botStatus = 'locked';
      patch.lockedUntil = minutesFromNow(err.lockDuration || 15);
      patch.lockReason = stage;
      break;
    case 'orphan_limit':
      patch.botStatus = 'blocked';
      patch.lockReason = 'orphan_limit';
      break;
    case 'already_completed':
      patch.botStatus = 'blocked';
      patch.lockReason = 'already_completed';
      break;
    case 'pending_otp':
      patch.botStatus = 'awaiting_otp';
      patch.otpRequestedAt = new Date();
      patch.otpExpiresAt = minutesFromNow(err.remainingOtpMinutes || 5);
      break;
    default:
      patch.botStatus = /مسدود/.test(message) ? 'blocked' : 'failed';
      if (patch.botStatus === 'blocked') patch.lockReason = 'account_blocked';
  }

  return patch;
};

export const isCriticalResult = (patch, result) =>
  patch.botStatus === 'blocked' || result?.error?.stage === 'orphan_limit';

export const driverFullName = (driver) => {
  const b = driver?.barnameData ?? {};
  return `${b.driverFirstName ?? ''} ${b.driverLastName ?? ''}`.trim() || 'راننده بدون نام';
};

// پیام‌های راهنما برای هر stage (برای نمایش در UI)
export const STAGE_HINTS = {
  validation: 'اطلاعات بارنامه ناقص است؛ فرم راننده را کامل کنید.',
  locked: 'حساب این راننده موقتاً قفل است؛ تا پایان زمان قفل صبر کنید.',
  orphan_limit: 'اسناد تأییدنشده به حد مجاز رسیده؛ ابتدا اسناد قبلی را در سامانه لغو کنید.',
  pending_otp: 'کد پیامکی قبلی هنوز معتبر است؛ همان کد را وارد کنید.',
  otp_expired: 'کد پیامکی منقضی شد؛ سند قبلی را در سامانه بررسی کنید.',
  already_completed: 'برای این حساب قبلاً بارنامه صادر شده است.',
  lock_expired: 'قفل منقضی شده؛ باید دوباره ثبت اولیه انجام شود.',
  login_page: 'سامانه مرکزی در دسترس نیست؛ چند دقیقه بعد تلاش کنید.',
  login: 'کد ملی یا رمز عبور سامانه اشتباه است.',
  form_page: 'صفحه فرم سامانه لود نشد؛ بعداً تلاش کنید.',
  register: 'سامانه اطلاعات را نپذیرفت؛ پیام خطا را بررسی کنید.',
  unexpected: 'خطای شبکه یا سیستمی؛ بعداً تلاش کنید.',
};