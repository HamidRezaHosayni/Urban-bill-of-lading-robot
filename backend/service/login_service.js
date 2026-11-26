import jwt from 'jsonwebtoken';
import { UserModel } from '../model/userModel.js';

// یافتن کاربر بر اساس موبایل، ایمیل یا نام کاربری
export const findUserByIdentifier = async (identifier) => {
  return await UserModel.findOne({
    $or: [
      { mobile: identifier },
      { email: identifier },
      { username: identifier }
    ]
  });
};

// تولید توکن JWT با اطلاعات درخواستی شما
export const generateLoginToken = (user) => {
  const payload = {
    _id: user._id,
    email: user.email,
    username: user.username,
    role: user.role,
    subscription: user.subscription,
    subscriptionPeriod: user.subscriptionPeriod,
    isActive: user.isActive
  };

  // کلید محرمانه بهتر است در فایل .env بک‌اند تعریف شود
  const secret = process.env.JWT_SECRET;
  
  return jwt.sign(payload, secret, { expiresIn: '7d' }); // اعتبار ۷ روزه
};