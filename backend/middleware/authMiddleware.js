import jwt from 'jsonwebtoken';
import { UserModel } from '../model/userModel.js';

const hasSubscription = (user) => Boolean(user.subscriptionPlan || user.subscription);

export const authMiddleware = async (req, res, next) => {
  try {
    let token = req.cookies?.auth_token;
    if (!token) {
      const authHeader = req.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer ')) token = authHeader.substring(7);
    }

    if (!token) {
      return res.status(401).json({ success: false, message: 'دسترسی غیرمجاز. لطفاً وارد شوید.' });
    }

    const secret = process.env.JWT_SECRET || 'your_super_secret_jwt_key_change_me';
    const decoded = jwt.verify(token, secret);
    const user = await UserModel.findById(decoded._id).select('-password');

    if (!user) {
      return res.status(401).json({ success: false, message: 'کاربر یافت نشد.' });
    }

    // حساب غیرفعال (هر دو نقش)
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DISABLED',
        message: 'حساب کاربری شما غیرفعال است یا اشتراک شما به پایان رسیده است.',
      });
    }

    // ✅ فقط user به اشتراک نیاز دارد؛ admin معاف است
    if (user.role === 'user' && !hasSubscription(user)) {
      return res.status(403).json({
        success: false,
        code: 'NO_SUBSCRIPTION',
        message: 'شما اشتراک فعال ندارید. لطفاً اشتراک تهیه کنید.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'توکن شما منقضی شده است. لطفاً دوباره وارد شوید.' });
    }
    return res.status(401).json({ success: false, message: 'توکن نامعتبر است.' });
  }
};

// فقط admin
export const adminMiddleware = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'دسترسی به این بخش فقط برای مدیران سیستم مجاز است.' });
  }
  next();
};