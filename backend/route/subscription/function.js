import { z } from 'zod';

export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'شناسه نامعتبر است');

export const activateSchema = z.object({
  userId: objectIdSchema,
  planKey: z.enum(['1m', '2m', '3m', '1y', 'unlimited']),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'تاریخ شروع نامعتبر است').optional(),
  note: z.string().max(300).default(''),
});