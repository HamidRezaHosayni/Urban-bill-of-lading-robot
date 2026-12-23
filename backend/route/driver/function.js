import { z } from 'zod';

// شناسه MongoDB
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه راننده نامعتبر است');

export const toEnglishDigits = (value = '') =>
  String(value ?? '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

const numeric = (length, message) =>
  z.preprocess((v) => toEnglishDigits(v).trim(), z.string().length(length, message).regex(/^\d+$/, message));

const mobileField = z.preprocess(
  (v) => toEnglishDigits(v).trim(),
  z.string().regex(/^09\d{9}$/, 'شماره همراه نامعتبر است')
);

const coordinateSchema = z.object({
  lat: z.number({ invalid_type_error: 'عرض جغرافیایی باید عدد باشد' }),
  lng: z.number({ invalid_type_error: 'طول جغرافیایی باید عدد باشد' }),
});

const locationSchema = z.object({
  address: z.string().trim().min(5, 'آدرس را کامل وارد کنید'),
  cityName: z.string().trim().min(1, 'نام شهر الزامی است'),
  cityId: z.number({ invalid_type_error: 'شناسه شهر باید عدد باشد' }).int().positive('شناسه شهر نامعتبر است'),
  postalCode: numeric(10, 'کد پستی باید ۱۰ رقم باشد'),
  coordinates: z.array(coordinateSchema).min(1, 'حداقل یک نقطه روی نقشه انتخاب کنید'),
});

const loadItemSchema = z.object({
  ID: z.string().optional().default('1'),
  ProductId: z.string().trim().min(1, 'شناسه محصول الزامی است'),
  Wheight: z.string().trim().min(1, 'وزن الزامی است'),
  PackTypeId: z.string().trim().min(1, 'نوع بسته‌بندی الزامی است'),
  Description: z.string().optional().default(''),
  BoxNum: z.string().optional().default('1'),
  Name: z.string().trim().min(1, 'نام کالا الزامی است'),
});

export const barnameDataSchema = z.object({
  driverFirstName: z.string().trim().min(2, 'نام راننده حداقل ۲ حرف باشد'),
  driverLastName: z.string().trim().min(2, 'نام خانوادگی راننده حداقل ۲ حرف باشد'),
  driverMobile: mobileField,
  driverNationalCode: numeric(10, 'کد ملی راننده باید ۱۰ رقم باشد'),

  senderFirstName: z.string().trim().min(1, 'نام فرستنده الزامی است'),
  senderLastName: z.string().trim().min(1, 'نام خانوادگی فرستنده الزامی است'),
  senderMobile: mobileField,
  senderNationalCode: numeric(10, 'کد ملی فرستنده باید ۱۰ رقم باشد'),
  senderTelNumber: z.string().trim().min(1, 'تلفن فرستنده الزامی است'),
  senderPostalCode: numeric(10, 'کد پستی فرستنده باید ۱۰ رقم باشد'),

  receiverFirstName: z.string().trim().min(1, 'نام گیرنده الزامی است'),
  receiverLastName: z.string().trim().min(1, 'نام خانوادگی گیرنده الزامی است'),
  receiverMobile: mobileField,
  receiverNationalCode: numeric(10, 'کد ملی گیرنده باید ۱۰ رقم باشد'),
  receiverTelNumber: z.string().trim().min(1, 'تلفن گیرنده الزامی است'),
  receiverPostalCode: numeric(10, 'کد پستی گیرنده باید ۱۰ رقم باشد'),

  source: locationSchema,
  destination: locationSchema,

  t1: z.string().trim().min(1, 'بخش اول پلاک الزامی است'),
  t2: z.string().trim().min(1, 'بخش دوم پلاک الزامی است'),
  t3: z.string().trim().min(1, 'بخش سوم پلاک الزامی است'),
  t4: z.string().trim().min(1, 'بخش چهارم پلاک الزامی است'),
  truckId: z.number({ invalid_type_error: 'شناسه کامیون باید عدد باشد' }).int().positive(),

  rent: z.string().trim().regex(/^\d+$/, 'کرایه فقط عدد است'),
  preRent: z.string().trim().regex(/^\d*$/, 'پیش‌کرایه فقط عدد است').default('0'),
  postRent: z.string().trim().regex(/^\d+$/, 'پس‌کرایه فقط عدد است'),
  value: z.string().trim().regex(/^\d+$/, 'ارزش بار فقط عدد است'),

  loadList: z.array(loadItemSchema).min(1, 'حداقل یک کالا باید وارد شود'),

  SendSMS: z.boolean().optional().default(true),
  IsCompanySender: z.boolean().optional().default(false),
  IsCompanyReceiver: z.boolean().optional().default(false),
});

export const driverSchema = z.object({
  nationalCode: numeric(10, 'کد ملی راننده باید دقیقاً ۱۰ رقم باشد'),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
  barnameData: barnameDataSchema,
});

export const updateDriverSchema = z.object({
  nationalCode: numeric(10, 'کد ملی راننده باید دقیقاً ۱۰ رقم باشد').optional(),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد').optional(),
  barnameData: barnameDataSchema.optional(),
});

export const STATUS_GROUPS = {
  processing: ['queued', 'running'],
  problem: ['failed', 'locked', 'blocked'],
  unsent: ['pending', 'failed'],
};

export const driverQuerySchema = z.object({
  search: z.string().trim().max(80).optional().default(''),
  status: z
    .enum([
      'all', 'pending', 'queued', 'running', 'awaiting_otp',
      'success', 'failed', 'locked', 'blocked',
      'processing', 'problem', 'unsent',
    ])
    .optional()
    .default('all'),
  city: z.string().trim().max(60).optional().default('all'),
  sort: z.enum(['newest', 'oldest', 'name', 'nationalCode']).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(8),
});

export const escapeRegex = (str = '') => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const buildDriverFilter = (userId, query) => {
  const filter = { userId };

  if (query.status !== 'all') {
    const group = STATUS_GROUPS[query.status];
    filter.botStatus = group ? { $in: group } : query.status;
  }

  const groups = [];

  if (query.city && query.city !== 'all') {
    groups.push({
      $or: [
        { 'barnameData.source.cityName': query.city },
        { 'barnameData.destination.cityName': query.city },
      ],
    });
  }

  if (query.search) {
    const rx = new RegExp(escapeRegex(toEnglishDigits(query.search)), 'i');
    groups.push({
      $or: [
        { nationalCode: rx },
        { trackingCode: rx },
        { documentId: rx },
        { 'barnameData.driverFirstName': rx },
        { 'barnameData.driverLastName': rx },
        { 'barnameData.driverMobile': rx },
        { 'barnameData.driverNationalCode': rx },
        { 'barnameData.senderFirstName': rx },
        { 'barnameData.senderLastName': rx },
        { 'barnameData.receiverFirstName': rx },
        { 'barnameData.receiverLastName': rx },
        { 'barnameData.source.cityName': rx },
        { 'barnameData.destination.cityName': rx },
        { 'barnameData.t1': rx },
        { 'barnameData.t2': rx },
        { 'barnameData.t3': rx },
        { 'barnameData.t4': rx },
      ],
    });
  }

  if (groups.length === 1) Object.assign(filter, groups[0]);
  else if (groups.length > 1) filter.$and = groups;

  return filter;
};

export const buildDriverSort = (sort) => {
  switch (sort) {
    case 'oldest': return { createdAt: 1 };
    case 'name': return { 'barnameData.driverLastName': 1, 'barnameData.driverFirstName': 1 };
    case 'nationalCode': return { nationalCode: 1 };
    default: return { createdAt: -1 };
  }
};

const parseCoordinates = (jsonValue, lat, lng) => {
  if (jsonValue) {
    try {
      const arr = typeof jsonValue === 'string' ? JSON.parse(jsonValue) : jsonValue;
      if (Array.isArray(arr) && arr.length) {
        const points = arr
          .map((c) => ({ lat: Number(c.lat), lng: Number(c.lng) }))
          .filter((c) => Number.isFinite(c.lat) && Number.isFinite(c.lng));
        if (points.length) return points;
      }
    } catch { /* استفاده از lat/lng */ }
  }
  const la = Number(toEnglishDigits(lat));
  const ln = Number(toEnglishDigits(lng));
  return Number.isFinite(la) && Number.isFinite(ln) && (la !== 0 || ln !== 0) ? [{ lat: la, lng: ln }] : [];
};

const parseLoadList = (raw) => {
  if (!raw) return [];
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(arr) ? arr : [];
  } catch { return []; }
};

const s = (v) => String(v ?? '').trim();
const d = (v) => toEnglishDigits(v).replace(/\D/g, '');

export const mapExcelRowToDriver = (row) => ({
  nationalCode: d(row.nationalCode),
  password: String(row.password ?? ''),
  barnameData: {
    driverFirstName: s(row.driverFirstName),
    driverLastName: s(row.driverLastName),
    driverMobile: d(row.driverMobile),
    driverNationalCode: d(row.driverNationalCode || row.nationalCode),

    senderFirstName: s(row.senderFirstName),
    senderLastName: s(row.senderLastName),
    senderMobile: d(row.senderMobile),
    senderNationalCode: d(row.senderNationalCode),
    senderTelNumber: d(row.senderTelNumber),
    senderPostalCode: d(row.senderPostalCode),

    receiverFirstName: s(row.receiverFirstName),
    receiverLastName: s(row.receiverLastName),
    receiverMobile: d(row.receiverMobile),
    receiverNationalCode: d(row.receiverNationalCode),
    receiverTelNumber: d(row.receiverTelNumber),
    receiverPostalCode: d(row.receiverPostalCode),

    source: {
      address: s(row.sourceAddress),
      cityName: s(row.sourceCityName),
      cityId: Number(toEnglishDigits(row.sourceCityId)) || 0,
      postalCode: d(row.sourcePostalCode),
      coordinates: parseCoordinates(row.sourceCoordinates, row.sourceLatM, row.sourceLonM),
    },
    destination: {
      address: s(row.destinationAddress || row.DestinationAddress),
      cityName: s(row.destinationCityName || row.DestinationCityName),
      cityId: Number(toEnglishDigits(row.destinationCityId || row.destCityId)) || 0,
      postalCode: d(row.destinationPostalCode || row.DestinationPostalCode),
      coordinates: parseCoordinates(row.destinationCoordinates, row.destLatM, row.destLonM),
    },

    t1: s(row.t1), t2: s(row.t2), t3: s(row.t3), t4: s(row.t4),
    truckId: Number(toEnglishDigits(row.truckId)) || 0,

    rent: d(row.rent),
    preRent: d(row.preRent) || '0',
    postRent: d(row.postRent),
    value: d(row.value),

    loadList: parseLoadList(row.loadList),
  },
});


// ═══════════════════════════════════════════════
// تبدیل سند راننده به ردیف اکسل (برای Export)
// ═══════════════════════════════════════════════

export const mapDriverToExcelRow = (driver) => {
  const d = driver.toObject ? driver.toObject() : driver;
  const b = d.barnameData || {};
  const src = b.source || {};
  const dst = b.destination || {};

  return {
    // حساب کاربری
    nationalCode: d.nationalCode || '',
    password: d.password || '',

    // راننده
    driverFirstName: b.driverFirstName || '',
    driverLastName: b.driverLastName || '',
    driverMobile: b.driverMobile || '',
    driverNationalCode: b.driverNationalCode || '',

    // فرستنده
    senderFirstName: b.senderFirstName || '',
    senderLastName: b.senderLastName || '',
    senderMobile: b.senderMobile || '',
    senderNationalCode: b.senderNationalCode || '',
    senderTelNumber: b.senderTelNumber || '',
    senderPostalCode: b.senderPostalCode || '',

    // گیرنده
    receiverFirstName: b.receiverFirstName || '',
    receiverLastName: b.receiverLastName || '',
    receiverMobile: b.receiverMobile || '',
    receiverNationalCode: b.receiverNationalCode || '',
    receiverTelNumber: b.receiverTelNumber || '',
    receiverPostalCode: b.receiverPostalCode || '',

    // مبدأ
    sourceAddress: src.address || '',
    sourceCityName: src.cityName || '',
    sourceCityId: src.cityId || 0,
    sourcePostalCode: src.postalCode || '',
    sourceCoordinates: JSON.stringify(src.coordinates || []),

    // مقصد
    destinationAddress: dst.address || '',
    destinationCityName: dst.cityName || '',
    destinationCityId: dst.cityId || 0,
    destinationPostalCode: dst.postalCode || '',
    destinationCoordinates: JSON.stringify(dst.coordinates || []),

    // پلاک
    t1: b.t1 || '',
    t2: b.t2 || '',
    t3: b.t3 || '',
    t4: b.t4 || '',
    truckId: b.truckId || 0,

    // مالی
    rent: b.rent || '',
    preRent: b.preRent || '0',
    postRent: b.postRent || '',
    value: b.value || '',

    // حمل
    shippingStartDate: b.shippingStartDate || '',
    shippingStartTime: b.shippingStartTime || '',

    // کالاها
    loadList: JSON.stringify(b.loadList || []),

    // تنظیمات
    SendSMS: b.SendSMS !== false,
    IsCompanySender: b.IsCompanySender === true,
    IsCompanyReceiver: b.IsCompanyReceiver === true,

    // فیلدهای دیتابیس (برای backup کامل)
    _id: String(d._id || ''),
    groupId: d.groupId ? String(d.groupId) : '',
    isActive: d.isActive !== false,
    botStatus: d.botStatus || 'pending',
    documentId: d.documentId || '',
    trackingCode: d.trackingCode || '',
    sentAt: d.sentAt ? new Date(d.sentAt).toISOString() : '',
    lastStage: d.lastStage || '',
    lastError: d.lastError || '',
    lastWarning: d.lastWarning || '',
    submissionMode: d.submissionMode || '',
    attemptCount: d.attemptCount || 0,
    lastAttemptAt: d.lastAttemptAt ? new Date(d.lastAttemptAt).toISOString() : '',
    otpRequestsToday: d.otpRequestsToday || 0,
    otpDailyLimit: d.otpDailyLimit || 2,
    otpWrongCount: d.otpWrongCount || 0,
    quotaResetAt: d.quotaResetAt ? new Date(d.quotaResetAt).toISOString() : '',
    isOtpNeeded: d.isOtpNeeded || null,
    otpVerifiedAt: d.otpVerifiedAt ? new Date(d.otpVerifiedAt).toISOString() : '',
    blockedAt: d.blockedAt ? new Date(d.blockedAt).toISOString() : '',
    manualOnly: d.manualOnly || false,
    otpRequestDay: d.otpRequestDay || '',
    otpReqCount: d.otpReqCount || 0,
    otpUnfulfilledToday: d.otpUnfulfilledToday || 0,
    otpWrongToday: d.otpWrongToday || 0,
    dailySendLimit: d.dailySendLimit || 0,
    dailySendCount: d.dailySendCount || 0,
    dailySendDay: d.dailySendDay || '',
    otpSource: d.otpSource || '',
    otpAttempts: d.otpAttempts || 0,
    otpAutoDocId: d.otpAutoDocId || '',
    otpDetectedCode: d.otpDetectedCode || '',
    otpDetectedAt: d.otpDetectedAt ? new Date(d.otpDetectedAt).toISOString() : '',
    otpSubmittedDocId: d.otpSubmittedDocId || '',
    tripEndAt: d.tripEndAt ? new Date(d.tripEndAt).toISOString() : '',
    tripStartedAt: d.tripStartedAt ? new Date(d.tripStartedAt).toISOString() : '',
    tripDistanceKm: d.tripDistanceKm || 0,
    tripDurationMinutes: d.tripDurationMinutes || 0,
    tripMode: d.tripMode || '',
    createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : '',
    updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : '',
  };
};




export const bulkIdsSchema = z.object({
  driverIds: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'شناسه نامعتبر')).min(1, 'حداقل یک راننده انتخاب کنید'),
});

export const bulkDailyLimitSchema = z.object({
  driverIds: z.array(z.string().regex(/^[a-f\d]{24}$/i, 'شناسه نامعتبر')).min(1, 'حداقل یک راننده انتخاب کنید'),
  dailyLimit: z.coerce.number().int('سقف باید عدد صحیح باشد').min(0, 'سقف نمی‌تواند منفی باشد').max(100, 'سقف حداکثر ۱۰۰ ارسال در روز'),
});