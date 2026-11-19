import { UserModel } from '../model/userModel.js';

// پیدا کردن کاربر با فیلتر کد ملی و شماره موبایل
export const findUserByCredentials = async ({ nationalCode, mobile }) => {
  return await UserModel.findOne({
    nationalCode,
    mobile,
    isActive: true,
  });
};

// ایجاد کاربر جدید در دیتابیس
export const createUser = async (userData) => {
  const newUser = new UserModel(userData);
  return await newUser.save();
};