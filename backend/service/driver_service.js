import mongoose from 'mongoose';
import { DriverModel } from '../model/driverModel.js';
import { SubmissionLogModel } from '../model/submissionLogModel.js';

// ═══════════ روز تهران ═══════════
const TEHRAN_OFFSET_MS = 3.5 * 3600 * 1000;
export const tehranDayKey = () =>
  new Date(Date.now() + TEHRAN_OFFSET_MS).toISOString().slice(0, 10);

// ═══════════ ثابت‌های گارد ─══════════
export const OTP_MAX_REQUESTS = Number(process.env.OTP_MAX_REQUESTS) || 2;
export const OTP_MAX_UNFULFILLED = Number(process.env.OTP_MAX_UNFULFILLED) || 2;
export const OTP_MAX_WRONG = Number(process.env.OTP_MAX_WRONG) || 2;
export const BLOCK_DURATION_MS = 24 * 3600 * 1000; // ۲۴ ساعت
export const TRIP_SPEED_KMH = Number(process.env.TRIP_SPEED_KMH) || 70;       // سرعت پیش‌فرض کامیون
export const TRIP_LOADING_MINUTES = Number(process.env.TRIP_LOADING_MINUTES) || 30; // زمان بارگیری/تخلیه
export const TRIP_POLL_MS = Number(process.env.TRIP_POLL_MS) || 60000;  


const OTP_FIELDS = 'otpRequestDay otpReqCount otpUnfulfilledToday otpWrongToday blockedAt manualOnly';

// ═══════════ شمارنده پایدار OTP ═══════════
export const otpCounters = (d) => {
  const day = tehranDayKey();
  const same = d?.otpRequestDay === day;
  return {
    day,
    requests: same ? Number(d?.otpReqCount) || 0 : 0,
    unfulfilled: same ? Number(d?.otpUnfulfilledToday) || 0 : 0,
    wrong: same ? Number(d?.otpWrongToday) || 0 : 0,
  };
};



// allow=false → هیچ ارسالی مجاز | auto=false → فقط دستی
export const otpGuard = (d) => {
  const c = otpCounters(d);
  // گارد ۱: چند بار کد وارد نشده (خطر مسدودی سامانه)
  if (c.unfulfilled >= OTP_MAX_UNFULFILLED) {
    return { allow: false, auto: false, hard: true, counters: c,
      reason: `${c.unfulfilled} بار کد وارد نشده. برای جلوگیری از مسدودی سامانه، راننده غیرفعال شد.` };
  }
  // گارد ۲: چند بار کد اشتباه (خطر مسدودی سامانه)
  if (c.wrong >= OTP_MAX_WRONG) {
    return { allow: false, auto: false, hard: true, counters: c,
      reason: `${c.wrong} بار کد اشتباه وارد شده. خطر مسدودی ۱۰ ساعته.` };
  }
  // گارد ۳: یک بار خطا داشته → فقط دستی (خودکار متوقف)
  if (c.unfulfilled >= 1 || c.wrong >= 1) {
    return { allow: true, auto: false, hard: false, counters: c,
      reason: 'یک بار خطا داشته است؛ ارسال خودکار متوقف شد. فقط دستی وارد کنید.' };
  }

  return { allow: true, auto: true, hard: false, counters: c, reason: null };
};

// ═══════════ قفل یکپارچه ─══════════
export const blockDriver = async (driverId, { reason, message }) => {
  const patch = {
    botStatus: 'blocked',
    isActive: false,
    lockReason: reason,
    lastStage: reason,
    lastError: message,
    blockedAt: new Date(),
    manualOnly: false,
  };
  return await DriverModel.findByIdAndUpdate(driverId, { $set: patch },
    { returnDocument: 'after' }).select('-password');
};

// ═══════════ آزادسازی یکپارچه ─══════════
export const unblockDriver = async (driverId, { resumeOtp = false, expiresAt = null, requestedAt = null, documentId = null } = {}) => {
  const day = tehranDayKey();
  const patch = {
    isActive: true,
    botStatus: resumeOtp ? 'awaiting_otp' : 'pending',
    lockedUntil: null,
    lockReason: null,
    lastStage: 'activated_by_user',
    lastError: null,
    lastWarning: null,
    // ریست شمارنده‌ها
    otpRequestDay: day,
    otpReqCount: 0,
    otpUnfulfilledToday: 0,
    otpWrongToday: 0,
    otpRequestsToday: 0,
    otpWrongCount: 0,
    quotaResetAt: null,
    // پرچم دستی
    manualOnly: true,
  };
  if (resumeOtp) {
    patch.documentId = documentId;
    patch.otpRequestedAt = requestedAt;
    patch.otpExpiresAt = expiresAt;
    patch.isOtpNeeded = true;
    patch.otpSubmittedDocId = null;
    patch.otpAutoDocId = null;
  }
  return await DriverModel.findByIdAndUpdate(driverId, { $set: patch },
    { returnDocument: 'after' }).select('-password');
};

// ═══════════ آزادسازی خودکار بعد از ۲۴ ساعت ─══════════
export const releaseBlockedAfter24h = async (userId = null) => {
  const cutoff = new Date(Date.now() - BLOCK_DURATION_MS);
  const f = {
    botStatus: 'blocked',
    isActive: false,
    blockedAt: { $ne: null, $lte: cutoff },
  };
  if (userId) f.userId = userId;

  const docs = await DriverModel.find(f).select('_id nationalCode barnameData.driverFirstName barnameData.driverLastName');
  if (!docs.length) return 0;

  await DriverModel.bulkWrite(docs.map((d) => ({
    updateOne: {
      filter: { _id: d._id },
      update: {
        $set: {
          isActive: true,
          botStatus: 'pending',
          manualOnly: false,
          blockedAt: null,
          lockReason: null,
          lastStage: 'auto_released_24h',
          lastError: null,
          // ریست شمارنده‌ها
          otpRequestDay: tehranDayKey(),
          otpReqCount: 0,
          otpUnfulfilledToday: 0,
          otpWrongToday: 0,
          otpRequestsToday: 0,
          otpWrongCount: 0,
          quotaResetAt: null,
        },
      },
    },
  })));

  const names = docs.map((d) => `${d.barnameData?.driverFirstName || ''} ${d.barnameData?.driverLastName || ''}`.trim() || d.nationalCode);
  console.warn(`⏰[SWEEPER] ${docs.length} راننده بعد از ۲۴ ساعت آزاد شدند: ${names.join('، ')}`);
  return docs.length;
};

// ═══════════ شمارنده‌ها ─══════════
export const bumpOtpRequest = async (driverId) => {
  const d = await DriverModel.findById(driverId).select(OTP_FIELDS);
  if (!d) return;
  const day = tehranDayKey();
  const same = d.otpRequestDay === day;
  const requests = (same ? Number(d.otpReqCount) || 0 : 0) + 1;
  await DriverModel.findByIdAndUpdate(driverId, {
    $set: {
      otpRequestDay: day,
      otpReqCount: requests,
      otpRequestsToday: requests,
      otpUnfulfilledToday: same ? Number(d.otpUnfulfilledToday) || 0 : 0,
      otpWrongToday: same ? Number(d.otpWrongToday) || 0 : 0,
      otpDetectedCode: null, otpDetectedAt: null,
      otpAutoDocId: null, otpSubmittedDocId: null, otpVerifiedAt: null,
    },
  });
};

export const bumpOtpWrong = async (driverId) => {
  const d = await DriverModel.findById(driverId).select(OTP_FIELDS);
  if (!d) return;
  const day = tehranDayKey();
  const same = d.otpRequestDay === day;
  const wrong = (same ? Number(d.otpWrongToday) || 0 : 0) + 1;
  await DriverModel.findByIdAndUpdate(driverId, {
    $set: { otpRequestDay: day, otpWrongToday: wrong, otpWrongCount: wrong },
  });
};

// ریست otpUnfulfilledToday بعد از ثبت اولیه موفق
export const resetOtpUnfulfilled = async (driverId) => {
  const d = await DriverModel.findById(driverId).select(OTP_FIELDS);
  if (!d) return;
  const day = tehranDayKey();
  await DriverModel.findByIdAndUpdate(driverId, {
    $set: {
      otpRequestDay: day,
      otpReqCount: (d.otpRequestDay === day ? Number(d.otpReqCount) || 0 : 0) + 1,
      otpRequestsToday: (d.otpRequestDay === day ? Number(d.otpRequestsToday) || 0 : 0) + 1,
      otpUnfulfilledToday: 0,  // ← ریست بعد از ثبت موفق
      manualOnly: false,       // ← پرچم دستی پاک می‌شود
    },
  });
};

// ریست otpWrongToday بعد از تأیید موفق OTP
export const resetOtpWrong = async (driverId) => {
  const d = await DriverModel.findById(driverId).select(OTP_FIELDS);
  if (!d) return;
  const day = tehranDayKey();
  await DriverModel.findByIdAndUpdate(driverId, {
    $set: {
      otpRequestDay: day,
      otpWrongToday: 0,  // ← ریست بعد از تأیید موفق
      otpWrongCount: 0,
    },
  });
};

// ═══════════ CRUD ─══════════
export const createDriver = async (data, userId) => await new DriverModel({ ...data, userId }).save();

export const findDriverByNationalCode = async (nationalCode, excludeId = null) => {
  const f = { nationalCode };
  if (excludeId) f._id = { $ne: excludeId };
  return await DriverModel.findOne(f);
};

export const getDriversPage = async (filter, sort, page, limit) => {
  const [items, total] = await Promise.all([
    DriverModel.find(filter).select('-password').sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    DriverModel.countDocuments(filter),
  ]);
  return { items, total };
};

export const getDriverStats = async (userId) => {
  const rows = await DriverModel.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(String(userId)) } },
    { $group: { _id: '$botStatus', count: { $sum: 1 } } },
  ]);
  const s = {
    total: 0, pending: 0, queued: 0, running: 0, awaiting_otp: 0, verifying: 0,
    success: 0, failed: 0, locked: 0, blocked: 0,
  };
  rows.forEach((r) => { if (r._id && s[r._id] !== undefined) s[r._id] = r.count; s.total += r.count; });
  s.processing = s.queued + s.running + s.verifying;
  s.problem = s.failed + s.locked + s.blocked;
  s.unsent = s.pending + s.failed;
  return s;
};

export const getDriverCities = async (userId) => {
  const [a, b] = await Promise.all([
    DriverModel.distinct('barnameData.source.cityName', { userId }),
    DriverModel.distinct('barnameData.destination.cityName', { userId }),
  ]);
  return [...new Set([...a, ...b])].filter(Boolean).sort((x, y) => x.localeCompare(y, 'fa'));
};

export const getDriverByIdSafe = async (id, userId) =>
  await DriverModel.findOne({ _id: id, userId }).select('-password').lean();

export const getDriverById = async (id, userId) => await DriverModel.findOne({ _id: id, userId });

export const updateDriverById = async (id, userId, data) =>
  await DriverModel.findOneAndUpdate({ _id: id, userId }, { $set: data },
    { returnDocument: 'after', runValidators: true }).select('-password');

export const deleteDriverById = async (id, userId) =>
  await DriverModel.findOneAndDelete({ _id: id, userId });

// ═══════════ آزادسازی خودکار ─══════════
export const expireOtpWindows = async (userId = null) => {
  const day = tehranDayKey();
  const f = {
    botStatus: 'awaiting_otp',
    otpExpiresAt: { $ne: null, $lte: new Date() },
    otpRequestedAt: { $ne: null },
  };
  if (userId) f.userId = userId;

  const docs = await DriverModel.find(f).select(`_id ${OTP_FIELDS} nationalCode barnameData.driverFirstName barnameData.driverLastName`);
  if (!docs.length) return 0;

  await DriverModel.bulkWrite(docs.map((d) => ({
    updateOne: {
      filter: { _id: d._id },
      update: {
        $set: {
          botStatus: 'blocked',
          isActive: false,
          lockReason: 'otp_unfulfilled_limit',
          lastStage: 'otp_window_elapsed',
          lastError: `مهلت ۵ دقیقه‌ای کد تمام شد بدون ورود کد (${(d.otpUnfulfilledToday || 0) + 1}/${OTP_MAX_UNFULFILLED}). راننده غیرفعال شد — مدیر باید دستی فعال کند.`,
          blockedAt: new Date(),
          manualOnly: false,
          otpRequestedAt: null,
          otpExpiresAt: null,
          otpRequestDay: day,
          otpUnfulfilledToday: (d.otpRequestDay === day ? Number(d.otpUnfulfilledToday) || 0 : 0) + 1,
        },
      },
    },
  })));

  return docs.length;
};

export const releaseExpiredLocks = async (userId = null) => {
  const f = { botStatus: 'locked', lockedUntil: { $ne: null, $lte: new Date() } };
  if (userId) f.userId = userId;
  const r = await DriverModel.updateMany(f, {
    $set: {
      botStatus: 'pending',
      isActive: false,
      lastStage: 'lock_released',
      lastError: 'قفل موقت تمام شد. برای ارسال مجدد، مدیر باید راننده را دستی فعال کند.',
      blockedAt: new Date(),
      lockedUntil: null,
      lockReason: null,
    },
  });
  return r.modifiedCount ?? 0;
};

export const resetDailyQuota = async (userId = null) => {
  const day = tehranDayKey();
  const f = { otpRequestDay: { $nin: ['', day] } };
  if (userId) f.userId = userId;
  const r = await DriverModel.updateMany(f, {
    $set: {
      otpRequestDay: day, otpReqCount: 0, otpUnfulfilledToday: 0, otpWrongToday: 0,
      otpRequestsToday: 0, otpWrongCount: 0, quotaResetAt: null,
    },
  });
  return r.modifiedCount ?? 0;
};

export const runSubmissionMaintenance = async (userId = null) => {
  const [otpReleased, locksReleased, quotaReset, blockedReleased, tripsEnded] = await Promise.all([
    expireOtpWindows(userId),
    releaseExpiredLocks(userId),
    resetDailyQuota(userId),
    releaseBlockedAfter24h(userId),
    checkExpiredTrips(),
  ]);
  return { otpReleased, locksReleased, quotaReset, blockedReleased, tripsEnded };
};

// ═══════════ صف ─══════════
export const getEligibleDrivers = async (userId, { includeFailed = true, driverIds = null, groupId = null } = {}) => {
  const now = new Date();
  const day = tehranDayKey();
  const f = {
    userId,
    isActive: true,
    manualOnly: { $ne: true },
    botStatus: { $in: includeFailed ? ['pending', 'failed'] : ['pending'] },
    $and: [
      { $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] },
      { $or: [
        { dailySendLimit: { $not: { $gt: 0 } } },
        { dailySendDay: { $ne: day } },
        { $expr: { $lt: [{ $ifNull: ['$dailySendCount', 0] }, '$dailySendLimit'] } },
      ] },
      // راننده‌های in_trip که tripEndAt نگذشته را حذف کن
      { $or: [
        { botStatus: { $ne: 'in_trip' } },
        { tripEndAt: { $lte: now } },
      ] },
    ],
  };
  if (groupId) f.groupId = new mongoose.Types.ObjectId(String(groupId));
  if (driverIds?.length) f._id = { $in: driverIds };

  const rows = await DriverModel.find(f)
    .select(`_id nationalCode isActive groupId manualOnly ${OTP_FIELDS} barnameData.driverFirstName barnameData.driverLastName`)
    .sort({ createdAt: 1 }).lean();

  return rows.filter((d) => {
    const c = otpCounters(d);
    if (c.requests >= OTP_MAX_REQUESTS) return false;
    return otpGuard(d).auto;
  });
};

export const markDriversQueued = async (userId, ids) =>
  await DriverModel.updateMany(
    { _id: { $in: ids }, userId, botStatus: { $in: ['pending', 'failed'] } },
    { $set: { botStatus: 'queued', lastError: null, lastStage: null } }
  );

export const markDriversPending = async (userId, ids) =>
  await DriverModel.updateMany({ _id: { $in: ids }, userId, botStatus: 'queued' },
    { $set: { botStatus: 'pending' } });

export const releaseStaleDrivers = async (userId) =>
  await DriverModel.updateMany({ userId, botStatus: { $in: ['queued', 'running'] } },
    { $set: { botStatus: 'pending', lastError: 'ارسال ناتمام ماند.' } });

export const applySubmissionPatch = async (driverId, patch) => {
  const clean = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
  return await DriverModel.findByIdAndUpdate(driverId, { $set: clean, $inc: { attemptCount: 1 } },
    { returnDocument: 'after' }).select('-password');
};

export const setDriverStatus = async (driverId, botStatus, extra = {}) =>
  await DriverModel.findByIdAndUpdate(driverId, { $set: { botStatus, ...extra } },
    { returnDocument: 'after' }).select('-password');

// ═══════════ سقف ارسال روزانه ─══════════
export const checkDailySendLimit = (driver) => {
  const limit = Number(driver?.dailySendLimit) || 0;
  if (limit <= 0) return { allowed: true, limit: 0, count: 0, remaining: null };
  const day = tehranDayKey();
  const count = driver?.dailySendDay === day ? Number(driver?.dailySendCount) || 0 : 0;
  return { allowed: count < limit, limit, count, remaining: Math.max(0, limit - count) };
};

// گارد سقف ارسال روزانه — برای ارسال دستی و خودکار
export const dailySendGuard = (driver) => {
  const limit = Number(driver?.dailySendLimit) || 0;
  if (limit <= 0) return { allowed: true, limit: 0, count: 0, remaining: null };
  
  const day = tehranDayKey();
  const count = driver?.dailySendDay === day ? Number(driver?.dailySendCount) || 0 : 0;
  const allowed = count < limit;
  
  return {
    allowed,
    limit,
    count,
    remaining: Math.max(0, limit - count),
    message: allowed ? null : `سقف ارسال روزانه (${limit} بار) پر شده است. آمار را صفر کنید یا سقف را افزایش دهید.`,
  };
};

export const incrementDailySend = async (driverId) => {
  const day = tehranDayKey();
  return await DriverModel.findByIdAndUpdate(
    driverId,
    [{ $set: {
        dailySendDay: day,
        dailySendCount: {
          $cond: [
            { $eq: [{ $ifNull: ['$dailySendDay', ''] }, day] },
            { $add: [{ $ifNull: ['$dailySendCount', 0] }, 1] },
            1,
          ],
        },
    } }],
    { new: true }
  );
};

// ═══════════ صفر کردن آمار ─══════════
export const resetDriverStats = async (userId, driverIds) => {
  const objectIds = driverIds.map((id) => new mongoose.Types.ObjectId(String(id)));

  const deletedLogs = await SubmissionLogModel.deleteMany({
    userId, driverId: { $in: objectIds },
  });

  const updated = await DriverModel.updateMany(
    { _id: { $in: objectIds }, userId },
    {
      $set: {
        attemptCount: 0, dailySendCount: 0, dailySendDay: '',
        otpRequestDay: '', otpReqCount: 0, otpUnfulfilledToday: 0, otpWrongToday: 0,
        otpRequestsToday: 0, otpWrongCount: 0, quotaResetAt: null,
        blockedAt: null, manualOnly: false,
      },
    }
  );

  return {
    deletedLogs: deletedLogs.deletedCount || 0,
    updatedDrivers: updated.modifiedCount || 0,
  };
};

export const setDailySendLimit = async (userId, driverIds, limit) => {
  const objectIds = driverIds.map((id) => new mongoose.Types.ObjectId(String(id)));
  const updated = await DriverModel.updateMany(
    { _id: { $in: objectIds }, userId },
    { $set: { dailySendLimit: limit } }
  );
  return updated.modifiedCount || 0;
};

// ═══════════ محاسبه زمان باقی‌مانده ─══════════
export const getBlockedRemainingMs = (driver) => {
  if (!driver?.blockedAt) return null;
  const elapsed = Date.now() - new Date(driver.blockedAt).getTime();
  const remaining = BLOCK_DURATION_MS - elapsed;
  return remaining > 0 ? remaining : 0;
};

export const formatBlockedRemaining = (driver) => {
  const ms = getBlockedRemainingMs(driver);
  if (ms === null) return null;
  if (ms <= 0) return '۰:۰۰';
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${hours}س ${String(minutes).padStart(2, '0')}د ${String(seconds).padStart(2, '0')}ث`;
};

// ═══════════ محاسبه فاصله (Haversine) ═══════════
export const calculateDistanceKm = (lat1, lng1, lat2, lng2) => {
  const R = 6371;
  const toRad = (v) => (v * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10; // گرد به 1 رقم اعشار
};

// ═══════════ مرکز مختصات یک location ═══════════
export const centerOfLocation = (loc) => {
  const pts = (loc?.coordinates || []).filter((c) => Number.isFinite(c?.lat) && Number.isFinite(c?.lng));
  if (!pts.length) return null;
  const s = pts.reduce((a, c) => ({ lat: a.lat + c.lat, lng: a.lng + c.lng }), { lat: 0, lng: 0 });
  return { lat: s.lat / pts.length, lng: s.lng / pts.length };
};

// ═══════════ محاسبه زمان سفر ═══════════
export const calculateTripDuration = (distanceKm, speedKmh = TRIP_SPEED_KMH, loadingMin = TRIP_LOADING_MINUTES) => {
  const MIN_TRIP_MINUTES = 60; // ← حداقل ۱ ساعت (۳۰ مسیر + ۳۰ بارگیری)
  if (!distanceKm || distanceKm <= 0) return MIN_TRIP_MINUTES;
  const travelMinutes = (distanceKm / speedKmh) * 60;
  return Math.max(MIN_TRIP_MINUTES, Math.round(travelMinutes + loadingMin));
};

// ═══════════ معکوس کردن بارنامه (برگشت) ═══════════
export const reverseBarnameData = (barnameData) => {
  if (!barnameData) return barnameData;
  return {
    ...barnameData,
    source: barnameData.destination,
    destination: barnameData.source,
  };
};

// ═══════════ شروع سفر (بعد از ثبت موفق) ═══════════
export const startTrip = async (driverId) => {
  const driver = await DriverModel.findById(driverId);
  if (!driver?.barnameData) return null;

  const src = centerOfLocation(driver.barnameData.source);
  const dst = centerOfLocation(driver.barnameData.destination);
  if (!src || !dst) return null;

  const distanceKm = calculateDistanceKm(src.lat, src.lng, dst.lat, dst.lng);
  const durationMinutes = calculateTripDuration(distanceKm);
  const tripEndAt = new Date(Date.now() + durationMinutes * 60000);

  const updated = await DriverModel.findByIdAndUpdate(
    driverId,
    {
      $set: {
        botStatus: 'in_trip',
        tripEndAt,
        tripStartedAt: new Date(),
        tripDistanceKm: distanceKm,
        tripDurationMinutes: durationMinutes,
        tripMode: driver.tripMode === 'return' ? 'forward' : 'return', // flip
      },
    },
    { returnDocument: 'after' }
  ).select('-password');

  console.log(`🚛[TRIP] شروع سفر برای ${driver.barnameData.driverFirstName} ${driver.barnameData.driverLastName}`);
  console.log(`   مسیر: ${driver.barnameData.source.cityName} → ${driver.barnameData.destination.cityName}`);
  console.log(`   فاصله: ${distanceKm} km | مدت: ${durationMinutes} دقیقه | پایان: ${tripEndAt.toISOString()}`);

  return updated;
};

// ═══════════ بررسی پایان سفرها (Sweeper) ═══════════
export const checkExpiredTrips = async () => {
  const now = new Date();
  const drivers = await DriverModel.find({
    botStatus: 'in_trip',
    tripEndAt: { $ne: null, $lte: now },
  }).select('_id barnameData tripMode tripDistanceKm tripDurationMinutes');

  if (!drivers.length) return 0;

  for (const d of drivers) {
    const reversed = reverseBarnameData(d.barnameData);
    const nextMode = d.tripMode === 'forward' ? 'return' : 'forward';

    await DriverModel.findByIdAndUpdate(d._id, {
      $set: {
        botStatus: 'pending',
        barnameData: reversed,
        tripMode: nextMode,
        tripEndAt: null,
        tripStartedAt: null,
        tripDistanceKm: 0,
        tripDurationMinutes: 0,
        lastStage: 'trip_ended',
        lastError: null,
      },
    });

    const name = `${d.barnameData?.driverFirstName || ''} ${d.barnameData?.driverLastName || ''}`.trim();
    console.log(`🏁[TRIP] پایان سفر ${name} — بارنامه برگشت آماده: ${reversed.source.cityName} → ${reversed.destination.cityName}`);
  }

  return drivers.length;
};

// ═══════════ آماده‌سازی راننده برای بارنامه برگشت ═══════════
export const resetDriverForReturn = async (driverId) => {
  const driver = await DriverModel.findById(driverId);
  if (!driver) return null;

  // معکوس کردن بارنامه (مقصد → مبدأ)
  const reversed = reverseBarnameData(driver.barnameData);
  const nextMode = driver.tripMode === 'forward' ? 'return' : 'forward';

  const updated = await DriverModel.findByIdAndUpdate(
    driverId,
    {
      $set: {
        botStatus: 'pending',
        barnameData: reversed,
        tripMode: nextMode,
        tripEndAt: null,
        tripStartedAt: null,
        tripDistanceKm: 0,
        tripDurationMinutes: 0,
        documentId: null,
        trackingCode: null,
        otpRequestedAt: null,
        otpExpiresAt: null,
        otpVerifiedAt: null,
        lastStage: 'return_ready',
        lastError: null,
        manualOnly: false,
        // ریست شمارنده‌های روزانه برای ثبت جدید
        dailySendCount: 0,
        dailySendDay: '',
        otpReqCount: 0,
        otpUnfulfilledToday: 0,
        otpWrongToday: 0,
        otpRequestsToday: 0,
        otpWrongCount: 0,
      },
    },
    { returnDocument: 'after' }
  ).select('-password');

  const name = `${driver.barnameData?.driverFirstName || ''} ${driver.barnameData?.driverLastName || ''}`.trim();
  console.log(`🔄[RETURN] راننده ${name} برای بارنامه برگشت آماده شد: ${reversed.source.cityName} → ${reversed.destination.cityName}`);

  return updated;
};