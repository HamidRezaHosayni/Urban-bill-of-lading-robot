import mongoose from 'mongoose';
import { DriverModel } from '../model/driverModel.js';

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
  const s = { total: 0, pending: 0, queued: 0, running: 0, awaiting_otp: 0, success: 0, failed: 0, locked: 0, blocked: 0 };
  rows.forEach((r) => { if (r._id && s[r._id] !== undefined) s[r._id] = r.count; s.total += r.count; });
  s.processing = s.queued + s.running;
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

// ═══════════ آزادسازی خودکار ═══════════

export const expireOtpWindows = async (userId = null) => {
  const f = { botStatus: 'awaiting_otp', otpExpiresAt: { $ne: null, $lte: new Date() } };
  if (userId) f.userId = userId;
  const r = await DriverModel.updateMany(f, {
    $set: {
      botStatus: 'pending', lastStage: 'otp_window_elapsed',
      lastError: 'مهلت کد تمام شد. می‌توانید دوباره درخواست دهید.',
      otpRequestedAt: null, otpExpiresAt: null,
    },
  });
  return r.modifiedCount ?? 0;
};

export const releaseExpiredLocks = async (userId = null) => {
  const f = { botStatus: { $in: ['locked', 'blocked'] }, lockedUntil: { $ne: null, $lte: new Date() } };
  if (userId) f.userId = userId;
  const r = await DriverModel.updateMany(f, {
    $set: {
      botStatus: 'pending', lastStage: 'lock_released', lastError: null,
      lockedUntil: null, lockReason: null,
    },
  });
  return r.modifiedCount ?? 0;
};

export const resetDailyQuota = async (userId = null) => {
  const f = { quotaResetAt: { $ne: null, $lte: new Date() } };
  if (userId) f.userId = userId;
  const r = await DriverModel.updateMany(f, {
    $set: { otpRequestsToday: 0, otpWrongCount: 0, quotaResetAt: null },
  });
  return r.modifiedCount ?? 0;
};

export const runSubmissionMaintenance = async (userId = null) => {
  const [otpReleased, locksReleased, quotaReset] = await Promise.all([
    expireOtpWindows(userId), releaseExpiredLocks(userId), resetDailyQuota(userId),
  ]);
  return { otpReleased, locksReleased, quotaReset };
};

// ═══════════ صف ═══════════

export const getEligibleDrivers = async (userId, { includeFailed = true, driverIds = null } = {}) => {
  const now = new Date();
  const f = {
    userId,
    botStatus: { $in: includeFailed ? ['pending', 'failed'] : ['pending'] },
    $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }],
    $expr: { $lt: ['$otpRequestsToday', '$otpDailyLimit'] },
  };
  if (driverIds?.length) f._id = { $in: driverIds };
  return await DriverModel.find(f)
    .select('_id nationalCode barnameData.driverFirstName barnameData.driverLastName')
    .sort({ createdAt: 1 }).lean();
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