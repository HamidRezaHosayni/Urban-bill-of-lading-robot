import { z } from 'zod';

// اسکیما پارامترهای فیلتر لاگ یک روز
export const logDayQuerySchema = z.object({
  level: z.enum(['all', 'info', 'success', 'warning', 'error']).default('all'),
  search: z.string().max(200).default(''),
});

// اسکیما تاریخ در URL
export const dateParamSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ نامعتبر است');