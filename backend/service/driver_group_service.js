import mongoose from 'mongoose';
import { DriverGroupModel } from '../model/driverGroupModel.js';
import { DriverModel } from '../model/driverModel.js';

const oid = (v) => new mongoose.Types.ObjectId(String(v));

export const getGroupsByUser = async (userId) =>
  await DriverGroupModel.aggregate([
    { $match: { userId: oid(userId) } },
    { $lookup: { from: 'drivers', localField: '_id', foreignField: 'groupId', as: 'members' } },
    { $project: { name: 1, createdAt: 1, memberCount: { $size: '$members' } } },
    { $sort: { createdAt: 1 } },
  ]);

export const createGroup = async (userId, name) =>
  await new DriverGroupModel({ userId, name }).save();

export const getGroupById = async (groupId, userId) =>
  await DriverGroupModel.findOne({ _id: groupId, userId });

export const deleteGroup = async (groupId, userId) => {
  const group = await DriverGroupModel.findOneAndDelete({ _id: groupId, userId });
  if (group) {
    await DriverModel.updateMany({ groupId: group._id }, { $set: { groupId: null } });
  }
  return group;
};

export const assignDriversToGroup = async (groupId, userId, driverIds) => {
  const drivers = await DriverModel.find({ _id: { $in: driverIds }, userId })
    .select('_id nationalCode groupId barnameData.driverFirstName barnameData.driverLastName')
    .populate('groupId', 'name');

  const conflicts = [];
  const assignable = [];

  for (const d of drivers) {
    const current = d.groupId ? String(d.groupId._id) : null;
    if (current && current !== String(groupId)) {
      conflicts.push({
        driverId: String(d._id),
        driverName:
          `${d.barnameData?.driverFirstName ?? ''} ${d.barnameData?.driverLastName ?? ''}`.trim() ||
          d.nationalCode,
        groupName: d.groupId?.name ?? 'گروه نامشخص',
      });
    } else {
      assignable.push(d._id);
    }
  }

  let assigned = 0;
  if (assignable.length) {
    const r = await DriverModel.updateMany(
      { _id: { $in: assignable }, userId },
      { $set: { groupId } }
    );
    assigned = r.modifiedCount ?? assignable.length;
  }

  return { assigned, conflicts };
};

export const unassignDrivers = async (groupId, userId, driverIds) => {
  const r = await DriverModel.updateMany(
    { _id: { $in: driverIds }, userId, groupId },
    { $set: { groupId: null } }
  );
  return r.modifiedCount ?? 0;
};