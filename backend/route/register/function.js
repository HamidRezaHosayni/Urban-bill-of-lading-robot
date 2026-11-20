import { z } from 'zod';
import bcrypt from 'bcryptjs';

// اسکیمای اعتبارسنجی ۸ فیلد ثبت‌نام با Zod
export const registerSchema = z
  .object({
    firstName: z
      .string({ required_error: 'وارد کردن نام الزامی است.' })
      .trim()
      .min(2, { message: 'نام باید حداقل ۲ کاراکتر باشد.' }),
    lastName: z
      .string({ required_error: 'وارد کردن نام خانوادگی الزامی است.' })
      .trim()
      .min(2, { message: 'نام خانوادگی باید حداقل ۲ کاراکتر باشد.' }),
    nationalCode: z
      .string({ required_error: 'وارد کردن کد ملی الزامی است.' })
      .regex(/^\d{10}$/, { message: 'کد ملی باید دقیقاً ۱۰ رقم و با اعداد انگلیسی باشد.' }),
    mobile: z
      .string({ required_error: 'وارد کردن شماره همراه الزامی است.' })
      .regex(/^09\d{9}$/, { message: 'فرمت شماره همراه صحیح نیست (مثال: 09123456789).' }),
    email: z
      .string({ required_error: 'وارد کردن ایمیل الزامی است.' })
      .trim()
      .email({ message: 'فرمت ایمیل معتبر نیست.' }),
    username: z
      .string({ required_error: 'وارد کردن نام کاربری الزامی است.' })
      .trim()
      .min(3, { message: 'نام کاربری باید حداقل ۳ کاراکتر باشد.' })
      .regex(/^[a-zA-Z0-9_.-]+$/, {
        message: 'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد و _ باشد.',
      }),
    password: z
      .string({ required_error: 'وارد کردن رمز عبور الزامی است.' })
      .min(6, { message: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' }),
    confirmPassword: z.string({ required_error: 'تکرار رمز عبور الزامی است.' }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'تکرار رمز عبور با رمز عبور مطابقت ندارد.',
    path: ['confirmPassword'],
  });

// تابع هش کردن رمز عبور قبل از ذخیره در دیتابیس
export const hashPassword = async (password) => {
  const salt = await bcrypt.genSalt(10);
  return await bcrypt.hash(password, salt);
};