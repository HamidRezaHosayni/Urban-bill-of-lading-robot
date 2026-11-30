import { DriverModel } from '../model/driverModel.js';

// ثبت راننده جدید
export const createDriver = async (driverData, userId) => {
  const driver = new DriverModel({ ...driverData, userId });
  return await driver.save();
};

// بررسی تکراری بودن کد ملی
export const findDriverByNationalCode = async (nationalCode) => {
  return await DriverModel.findOne({ nationalCode });
};

// لیست رانندگان یک کاربر
export const getDriversByUser = async (userId) => {
  return await DriverModel.find({ userId })
    .select('-password') // پسورد در لیست برگردانده نشود
    .sort({ createdAt: -1 });
};

// دریافت یک راننده خاص (با پسورد، فقط برای استفاده داخلی ربات)
export const getDriverById = async (driverId, userId) => {
  return await DriverModel.findOne({ _id: driverId, userId });
};

// دریافت یک راننده بدون پسورد (برای نمایش در فرانت‌اند)
export const getDriverByIdSafe = async (driverId, userId) => {
  return await DriverModel.findOne({ _id: driverId, userId }).select('-password');
};

// به‌روزرسانی راننده
export const updateDriver = async (driverId, userId, updateData) => {
  return await DriverModel.findOneAndUpdate(
    { _id: driverId, userId },
    { $set: updateData },
    { new: true, runValidators: true }
  ).select('-password');
};

// حذف راننده
export const deleteDriver = async (driverId, userId) => {
  return await DriverModel.findOneAndDelete({ _id: driverId, userId });
};

// به‌روزرسانی وضعیت ربات و کد رهگیری
export const updateBotStatus = async (driverId, status, trackingCode = null) => {
  return await DriverModel.findByIdAndUpdate(
    driverId,
    { botStatus: status, trackingCode },
    { new: true }
  );
};