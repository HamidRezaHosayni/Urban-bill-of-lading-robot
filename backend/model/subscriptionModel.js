import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  planKey: { type: String, enum: ['1m', '2m', '3m', '1y', 'unlimited'], required: true },
  planTitle: { type: String, required: true },
  months: { type: Number, default: null },
  price: { type: Number, default: 0 },
  purchasedAt: { type: Date, required: true },
  expiresAt: { type: Date, default: null }, // null = نامحدود
  activatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  activatedByName: { type: String, default: '' },
  note: { type: String, default: '' },
}, { timestamps: true });

subscriptionSchema.index({ userId: 1, createdAt: -1 });

export const SubscriptionModel =
  mongoose.models.Subscription || mongoose.model('Subscription', subscriptionSchema);