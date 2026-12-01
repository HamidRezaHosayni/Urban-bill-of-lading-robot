import mongoose from 'mongoose';
import { DriverModel } from '../model/driverModel.js';

export const createDriver = async (driverData, userId) => {
  const driver = new DriverModel({ ...driverData, userId });
  return await driver.save();
};

export const findDriverByNationalCode = async (nationalCode, excludeId = null) => {
  const filter = { nationalCode };
  if (excludeId) filter._id = { $ne: excludeId };
  return await DriverModel.findOne(filter);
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

  const stats = {
    total: 0, pending: 0, queued: 0, running: 0,
    awaiting_otp: 0, success: 0, failed: 0, locked: 0, blocked: 0,
  };
  rows.forEach((r) => {
    if (r._id && stats[r._id] !== undefined) stats[r._id] = r.count;
    stats.total += r.count;
  });

  stats.processing = stats.queued + stats.running;
  stats.problem = stats.failed + stats.locked + stats.blocked;
  stats.unsent = stats.pending + stats.failed;
  return stats;
};

export const getDriverCities = async (userId) => {
  const [a, b] = await Promise.all([
    DriverModel.distinct('barnameData.source.cityName', { userId }),
    DriverModel.distinct('barnameData.destination.cityName', { userId }),
  ]);
  return [...new Set([...a, ...b])].filter(Boolean).sort((x, y) => x.localeCompare(y, 'fa'));
};

export const getDriverByIdSafe = async (driverId, userId) =>
  await DriverModel.findOne({ _id: driverId, userId }).select('-password').lean();

// با رمز — فقط برای مصرف داخلی ربات
export const getDriverById = async (driverId, userId) =>
  await DriverModel.findOne({ _id: driverId, userId });

export const updateDriverById = async (driverId, userId, updateData) =>
  await DriverModel.findOneAndUpdate(
    { _id: driverId, userId },
    { $set: updateData },
    { new: true, runValidators: true }
  ).select('-password');

export const deleteDriverById = async (driverId, userId) =>
  await DriverModel.findOneAndDelete({ _id: driverId, userId });

// ───────── صف ارسال ─────────

export const getEligibleDrivers = async (userId, { includeFailed = true, driverIds = null } = {}) => {
  const statuses = includeFailed ? ['pending', 'failed'] : ['pending'];
  const filter = {
    userId,
    botStatus: { $in: statuses },
    $or: [{ lockedUntil: null }, { lockedUntil: { $lte: new Date() } }],
  };
  if (driverIds?.length) filter._id = { $in: driverIds };

  return await DriverModel.find(filter)
    .select('_id nationalCode barnameData.driverFirstName barnameData.driverLastName')
    .sort({ createdAt: 1 })
    .lean();
};

export const markDriversQueued = async (userId, ids) =>
  await DriverModel.updateMany(
    { _id: { $in: ids }, userId, botStatus: { $in: ['pending', 'failed'] } },
    { $set: { botStatus: 'queued', lastError: null, lastStage: null } }
  );

export const markDriversPending = async (userId, ids) =>
  await DriverModel.updateMany(
    { _id: { $in: ids }, userId, botStatus: 'queued' },
    { $set: { botStatus: 'pending' } }
  );

export const releaseStaleDrivers = async (userId) =>
  await DriverModel.updateMany(
    { userId, botStatus: { $in: ['queued', 'running'] } },
    { $set: { botStatus: 'pending', lastError: 'ارسال ناتمام ماند. دوباره تلاش کنید.' } }
  );

export const applySubmissionPatch = async (driverId, patch) =>
  await DriverModel.findByIdAndUpdate(
    driverId,
    { $set: patch, $inc: { attemptCount: 1 } },
    { new: true }
  ).select('-password');

export const setDriverStatus = async (driverId, botStatus, extra = {}) =>
  await DriverModel.findByIdAndUpdate(driverId, { $set: { botStatus, ...extra } }, { new: true })
    .select('-password');

export const updateBotStatus = async (driverId, status, trackingCode = null, lastError = null) =>
  await DriverModel.findByIdAndUpdate(
    driverId,
    {
      botStatus: status,
      trackingCode,
      lastError,
      sentAt: status === 'success' ? new Date() : null,
    },
    { new: true }
  );