import { z } from 'zod';

export const loginSchema = z.object({
  identifier: z.string()
    .trim()
    .min(3, 'شناسه کاربری (موبایل، ایمیل یا نام کاربری) باید حداقل ۳ کاراکتر باشد'),
  password: z.string()
    .min(1, 'وارد کردن رمز عبور الزامی است'),
});