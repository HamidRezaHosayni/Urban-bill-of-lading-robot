import { z } from 'zod';

// اسکیما ویرایش کاربر
export const updateUserSchema = z.object({
  firstName: z.string().min(2, 'نام باید حداقل ۲ کاراکتر باشد').optional(),
  lastName: z.string().min(2, 'نام خانوادگی باید حداقل ۲ کاراکتر باشد').optional(),
  mobile: z.string().regex(/^09[0-9]{9}$/, 'شماره موبایل نامعتبر است').optional(),
  nationalCode: z.string().regex(/^[0-9]{10}$/, 'کد ملی باید ۱۰ رقم باشد').optional(),
  email: z.string().email('ایمیل نامعتبر است').optional(),
  username: z.string().min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد').optional(),
  role: z.enum(['superadmin', 'admin', 'user']).optional(),
  subscription: z.enum(['bronze', 'silver', 'gold', null]).optional(),
  isActive: z.boolean().optional(),
});

// اسکیما تغییر وضعیت
export const userStatusSchema = z.object({
  isActive: z.boolean({
    required_error: 'مقدار isActive الزامی است',
    invalid_type_error: 'isActive باید boolean باشد',
  }),
});