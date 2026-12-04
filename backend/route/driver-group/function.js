import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه نامعتبر است');

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'نام گروه حداقل ۲ کاراکتر باشد').max(40, 'نام گروه حداکثر ۴۰ کاراکتر'),
});

export const assignSchema = z.object({
  driverIds: z.array(objectIdSchema).min(1, 'حداقل یک راننده انتخاب کنید'),
});