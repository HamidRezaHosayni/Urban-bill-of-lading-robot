import { UserModel } from '../model/userModel.js';

// بررسی تکراری نبودن کد ملی، شماره همراه، ایمیل یا نام کاربری قبل از ثبت‌نام
export const findExistingUser = async ({ nationalCode, mobile, email, username }) => {
  return await UserModel.findOne({
    $or: [
      { nationalCode },
      { mobile },
      { email: email.toLowerCase() },
      { username },
    ],
  });
};

// ذخیره کاربر جدید در دیتابیس (به‌صورت پیش‌فرض غیرفعال)
export const createUser = async (userData) => {
  const newUser = new UserModel({
    ...userData,
    isActive: false,
    subscription: null,
    subscriptionPeriod: null,
  });
  return await newUser.save();
};

// پیدا کردن کاربر با شناسه (ID)
export const findUserById = async (userId) => {
  return await UserModel.findById(userId);
};

// فعال‌سازی حساب کاربری با شناسه (ID)
export const activateUserById = async (userId) => {
  return await UserModel.findByIdAndUpdate(
    userId,
    { $set: { isActive: true } },
    { new: true }
  );
};

// دریافت تمام کاربران (برای بخش مدیریت)
export const getAllUsers = async () => {
  return await UserModel.find().select('-password').sort({ createdAt: -1 });
};

// به‌روزرسانی کاربر بر اساس ID
export const updateUserById = async (userId, updateData) => {
  return await UserModel.findByIdAndUpdate(
    userId,
    { $set: updateData },
    { new: true, runValidators: true }
  ).select('-password');
};

// حذف کاربر بر اساس ID
export const deleteUserById = async (userId) => {
  return await UserModel.findByIdAndDelete(userId);
};

// تغییر وضعیت فعال/غیرفعال کاربر
export const updateUserStatus = async (userId, isActive) => {
  return await UserModel.findByIdAndUpdate(
    userId,
    { $set: { isActive } },
    { new: true }
  ).select('-password');
};

// آمار کلی کاربران (برای گزارش)
export const getUserStats = async () => {
  const total = await UserModel.countDocuments();
  const active = await UserModel.countDocuments({ isActive: true });
  const inactive = await UserModel.countDocuments({ isActive: false });
  const superadmins = await UserModel.countDocuments({ role: 'superadmin' });
  const admins = await UserModel.countDocuments({ role: 'admin' });

  return {
    total,
    active,
    inactive,
    superadmins,
    admins,
  };
};