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