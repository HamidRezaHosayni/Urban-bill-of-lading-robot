import { z } from 'zod';

// اسکیمای اعتبارسنجی اطلاعات لاگین با Zod
export const loginSchema = z.object({
  nationalCode: z
    .string({ required_error: 'کد ملی الزامی است.' })
    .length(10, { message: 'کد ملی باید دقیقاً ۱۰ رقم باشد.' })
    .regex(/^\d+$/, { message: 'کد ملی فقط باید شامل اعداد باشد.' }),
  mobile: z
    .string({ required_error: 'شماره موبایل الزامی است.' })
    .regex(/^09\d{9}$/, { message: 'فرمت شماره موبایل صحیح نیست (مثال: 09123456789).' }),
  password: z
    .string({ required_error: 'رمز عبور الزامی است.' })
    .min(6, { message: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' }),
});