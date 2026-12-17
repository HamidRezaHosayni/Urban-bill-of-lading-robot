import express from 'express';
import jwt from 'jsonwebtoken';
import { loginSchema, buildIdentifierFilter, hasSubscription } from './function.js';
import { UserModel } from '../../model/userModel.js';
import { logSuccess, logError } from '../../service/logger_service.js';

const router = express.Router();

router.post('/', async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, message: parsed.error.errors[0]?.message || 'اطلاعات ورود نامعتبر است' });
    }

    const { identifier, password } = parsed.data;
    const user = await UserModel.findOne(buildIdentifierFilter(identifier));

    if (!user) {
      await logError({ module: 'auth', action: 'login_failed', message: `تلاش ناموفق برای ورود با شناسه ${identifier} (کاربر یافت نشد)`, ip: req.ip });
      return res.status(401).json({ success: false, message: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    const match = await user.comparePassword(password);
    if (!match) {
      await logError({ module: 'auth', action: 'login_failed', userId: user._id, userName: `${user.firstName} ${user.lastName}`, message: `رمز عبور اشتباه برای کاربر ${user.username}`, ip: req.ip });
      return res.status(401).json({ success: false, message: 'نام کاربری یا رمز عبور اشتباه است.' });
    }

    if (!user.isActive) {
      await logError({ module: 'auth', action: 'login_blocked', userId: user._id, userName: `${user.firstName} ${user.lastName}`, message: `ورود کاربر غیرفعال ${user.username} مسدود شد.`, ip: req.ip });
      return res.status(403).json({ success: false, code: 'ACCOUNT_DISABLED', message: 'حساب کاربری شما غیرفعال است یا اشتراک شما به پایان رسیده است.' });
    }

    // ✅ فقط user بدون اشتراک مسدود می‌شود؛ admin بدون اشتراک وارد می‌شود
    if (user.role === 'user' && !hasSubscription(user)) {
      await logError({ module: 'auth', action: 'login_no_subscription', userId: user._id, userName: `${user.firstName} ${user.lastName}`, message: `ورود کاربر ${user.username} به دلیل نداشتن اشتراک به صفحه خرید هدایت شد.`, ip: req.ip });
      return res.status(403).json({ success: false, code: 'NO_SUBSCRIPTION', message: 'شما اشتراک فعال ندارید. لطفاً اشتراک تهیه کنید.' });
    }

    const secret = process.env.JWT_SECRET || 'your_super_secret_jwt_key_change_me';
    const token = jwt.sign({ _id: user._id }, secret, { expiresIn: '7d' });

    res.cookie('auth_token', token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/',
    });

    await logSuccess({ module: 'auth', action: 'login', userId: user._id, userName: `${user.firstName} ${user.lastName}`, message: `کاربر ${user.username} با موفقیت وارد شد.`, ip: req.ip });

    const safeUser = user.toObject();
    delete safeUser.password;
    res.json({ success: true, message: 'ورود با موفقیت انجام شد.', user: safeUser });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;