import express from 'express';
import mongoose from 'mongoose';
import { registerSchema, hashPassword } from './function.js';
import {
  findExistingUser,
  createUser,
  findUserById,
  activateUserById,
} from '../../service/userService.js';
import { sendActivationEmail } from '../../service/emailService.js';

const router = express.Router();

// ۱. مسیر ثبت‌نام کاربر جدید: POST /api/register
router.post('/', async (req, res) => {
  try {
    // اعتبارسنجی ورودی‌های کاربر با Zod
    const validationResult = registerSchema.safeParse(req.body);

    if (!validationResult.success) {
      return res.status(400).json({
        success: false,
        message: 'اطلاعات واردشده معتبر نیست.',
        errors: validationResult.error.flatten().fieldErrors,
      });
    }

    const {
      firstName,
      lastName,
      nationalCode,
      mobile,
      email,
      username,
      password,
    } = validationResult.data;

    // بررسی تکراری نبودن اطلاعات در دیتابیس
    const existingUser = await findExistingUser({
      nationalCode,
      mobile,
      email,
      username,
    });

    if (existingUser) {
      let duplicateField = 'اطلاعات واردشده';
      if (existingUser.nationalCode === nationalCode) duplicateField = 'کد ملی';
      else if (existingUser.mobile === mobile) duplicateField = 'شماره همراه';
      else if (existingUser.email === email.toLowerCase()) duplicateField = 'ایمیل';
      else if (existingUser.username === username) duplicateField = 'نام کاربری';

      return res.status(409).json({
        success: false,
        message: `${duplicateField} قبلاً در سامانه ثبت شده است.`,
      });
    }

    // هش کردن رمز عبور و ذخیره کاربر به‌صورت غیرفعال (isActive: false)
    const hashedPassword = await hashPassword(password);

    const newUser = await createUser({
      firstName,
      lastName,
      nationalCode,
      mobile,
      email: email.toLowerCase(),
      username,
      password: hashedPassword,
    });

    // ارسال ایمیل فعال‌سازی حاوی لینک با شناسه کاربر
    try {
      await sendActivationEmail({
        to: newUser.email,
        firstName: newUser.firstName,
        userId: newUser._id.toString(),
      });
    } catch (mailError) {
      console.error('خطا در ارسال ایمیل فعال‌سازی:', mailError.message);
      return res.status(201).json({
        success: true,
        message:
          'حساب شما ثبت شد اما در ارسال ایمیل فعال‌سازی خطایی رخ داد. لطفاً تنظیمات ایمیل سرور را بررسی کنید.',
      });
    }

    return res.status(201).json({
      success: true,
      message:
        'ثبت‌نام با موفقیت انجام شد. لینک فعال‌سازی به ایمیل شما ارسال گردید؛ لطفاً ایمیل خود را بررسی کنید.',
      data: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
        isActive: newUser.isActive,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: 'خطای داخلی سرور هنگام ثبت‌نام',
      error: error.message,
    });
  }
});

// ۲. مسیر فعال‌سازی حساب از طریق لینک داخل ایمیل: GET /api/register/verify/:id
router.get('/verify/:id', async (req, res) => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';

  try {
    const { id } = req.params;

    // بررسی معتبر بودن فرمت ObjectId مانگو
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.redirect(`${frontendUrl}/account-activated?status=invalid`);
    }

    const user = await findUserById(id);

    if (!user) {
      return res.redirect(`${frontendUrl}/account-activated?status=not_found`);
    }

    if (user.isActive) {
      return res.redirect(`${frontendUrl}/account-activated?status=already_active`);
    }

    // فعال کردن حساب کاربر در دیتابیس
    await activateUserById(id);

    // هدایت کاربر به صفحه تایید در فرانت‌اند
    return res.redirect(`${frontendUrl}/account-activated?status=success`);
  } catch (error) {
    console.error('خطا در فعال‌سازی حساب:', error.message);
    return res.redirect(`${frontendUrl}/account-activated?status=error`);
  }
});

export default router;