import mongoose from 'mongoose';

export const DEFAULT_PLANS = [
  { key: '1m', title: 'اشتراک یک ماهه', months: 1, price: 150000 },
  { key: '2m', title: 'اشتراک دو ماهه', months: 2, price: 280000 },
  { key: '3m', title: 'اشتراک سه ماهه', months: 3, price: 390000 },
  { key: '1y', title: 'اشتراک یک ساله', months: 12, price: 1200000 },
];

const cardSchema = new mongoose.Schema({
  cardNumber: { type: String, required: true, trim: true },
  shebaNumber: { type: String, required: true, trim: true },
  ownerName: { type: String, default: '', trim: true },
  bankName: { type: String, default: '', trim: true },
  enabled: { type: Boolean, default: true },
});

const planSchema = new mongoose.Schema({
  key: { type: String, enum: ['1m', '2m', '3m', '1y'], required: true },
  title: { type: String, required: true, trim: true },
  months: { type: Number, required: true, min: 1 },
  price: { type: Number, required: true, min: 0 },
}, { _id: false });

const paymentSettingsSchema = new mongoose.Schema({
  singleton: { type: Boolean, default: true, unique: true },
  cards: { type: [cardSchema], default: [] },
  contact: {
    socialNetwork: {
      type: String,
      enum: ['telegram', 'whatsapp', 'instagram', 'eitaa', 'rubika', 'bale'],
      default: 'telegram',
    },
    socialId: { type: String, default: '', trim: true },
    displayName: { type: String, default: '', trim: true },
  },
  plans: { type: [planSchema], default: () => DEFAULT_PLANS },
}, { timestamps: true });

export const PaymentSettingsModel =
  mongoose.models.PaymentSettings || mongoose.model('PaymentSettings', paymentSettingsSchema);