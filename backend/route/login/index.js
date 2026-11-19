import express from 'express';
import { loginSchema } from './function.js';
import { findUserByCredentials } from '../../service/userService.js';

const router = express.Router();

// مسیر لاگین: POST /api/login
router.post('/', async (req, res) => {
  try {
    // ۱. اعتبارسنجی داده‌های ارسالی کاربر با Zod
    const validationResult = loginSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        message: 'خطا در اعتبارسنجی اطلاعات ورودی',
        errors: validationResult.error.flatten().fieldErrors,
      });
    }

    const { nationalCode, mobile, password } = validationResult.data;

    // ۲. فراخوانی سرویس دیتابیس برای بررسی وجود کاربر
    const user = await findUserByCredentials({ nationalCode, mobile });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'کاربری با این مشخصات یافت نشد یا حساب غیرفعال است.',
      });
    }

    // ۳. بررسی رمز عبور (در مراحل بعدی هش رمز عبور بررسی می‌شود)
    if (user.password !== password) {
      return res.status(401).json({
        success: false,
        message: 'رمز عبور اشتباه است.',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'ورود با موفقیت انجام شد.',
      data: {
        id: user._id,
        nationalCode: user.nationalCode,
        mobile: user.mobile,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'خطای داخلی سرور در فرآیند لاگین',
      error: error.message,
    });
  }
});

export default router;