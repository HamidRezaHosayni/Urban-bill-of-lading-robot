import { z } from 'zod';

const clean = (s) => String(s).replace(/[\s-]/g, '');

export const cardSchema = z.object({
  cardNumber: z.string().transform(clean).pipe(z.string().regex(/^\d{16}$/, 'شماره کارت باید ۱۶ رقم باشد')),
  shebaNumber: z.string().transform(clean).pipe(z.string().regex(/^IR\d{24}$/i, 'شبا باید با IR شروع شده و ۲۴ رقم داشته باشد')),
  ownerName: z.string().max(100).default(''),
  bankName: z.string().max(100).default(''),
  enabled: z.boolean().default(true),
});

export const contactSchema = z.object({
  socialNetwork: z.enum(['telegram', 'whatsapp', 'instagram', 'eitaa', 'rubika', 'bale']),
  socialId: z.string().min(2).max(100),
  displayName: z.string().max(100).default(''),
});

export const planSchema = z.object({
  key: z.enum(['1m', '2m', '3m', '1y']),
  title: z.string().min(2).max(60),
  months: z.number().int().min(1).max(24),
  price: z.number().min(0),
});

export const updatePaymentSchema = z.object({
  cards: z.array(cardSchema).max(10).optional(),
  contact: contactSchema.optional(),
  plans: z.array(planSchema).length(4).optional(),
});