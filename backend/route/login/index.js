import express from 'express';
import { loginSchema } from './function.js';
import { findUserByIdentifier, generateLoginToken } from '../../service/login_service.js';
import { logSuccess, logError } from '../../service/logger_service.js';


const router = express.Router();

router.post('/', async (req, res) => {
  try {
    // ۱. اعتبارسنجی داده‌های ورودی با Zod
    const validation = loginSchema.safeParse(req.body);
    if (!validation.success) {
      return res.status(400).json({ 
        success: false, 
        message: 'اطلاعات ورودی نامعتبر است', 
        errors: validation.error.errors 
      });
    }

    const { identifier, password } = validation.data;

    // ۲. جستجوی کاربر
    const user = await findUserByIdentifier(identifier);
    if (!user) {
      return res.status(401).json({ success: false, message: 'کاربری با این مشخصات یافت نشد.' });
    }

    // ۳. بررسی صحت رمز عبور
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'رمز عبور اشتباه است.' });
    }

    // ===== بررسی فعال بودن حساب (قبل از ست کردن کوکی) =====
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        code: 'ACCOUNT_DISABLED',
        message: 'حساب کاربری شما غیرفعال است. لطفاً با پشتیبانی تماس بگیرید.',
      });
    }

    // ۴. تولید توکن JWT
    const token = generateLoginToken(user);

    // ۵. تنظیم کوکی HTTP-Only روی مرورگر کاربر (امن‌ترین روش)
    res.cookie('auth_token', token, {
      httpOnly: true,          // جلوگیری از دسترسی جاوااسکریپت به کوکی (ضد XSS)
      secure: process.env.NODE_ENV === 'production', // فقط در HTTPS ارسال شود (در لوکال‌هاست false است)
      sameSite: 'lax',         // محافظت در برابر حملات CSRF
      maxAge: 7 * 24 * 60 * 60 * 1000, // ۷ روز به میلی‌ثانیه
    });

    await logSuccess({
      module: 'auth',
      action: 'login',
      userId: user._id,
      userName: `${user.firstName} ${user.lastName}`,
      message: `کاربر ${user.username} با موفقیت وارد شد.`,
      ip: req.ip,
    });

    // ۶. ارسال پاسخ موفقیت (فقط اطلاعات غیرحساس کاربر برای نمایش در UI فرانت‌اند)
    res.status(200).json({
      success: true,
      message: 'ورود با موفقیت انجام شد.',
      user: {
        _id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        username: user.username,
        role: user.role,
        subscription: user.subscription,
        isActive: user.isActive
      }
    });

  } catch (error) {
    console.error('Login Error:', error);

    await logError({
      module: 'auth',
      action: 'login_failed',
      message: `تلاش ناموفق برای ورود با شناسه ${values.identifier}`,
      ip: req.ip,
    });
    
    res.status(500).json({ success: false, message: 'خطای داخلی سرور' });
  }
});

export default router;