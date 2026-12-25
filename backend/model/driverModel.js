import mongoose from 'mongoose';

const coordinateSchema = new mongoose.Schema(
  { lat: { type: Number, required: true }, lng: { type: Number, required: true } }, { _id: false }
);

const locationSchema = new mongoose.Schema({
  address: { type: String, required: true, trim: true },
  cityName: { type: String, required: true, trim: true },
  cityId: { type: Number, required: true },
  postalCode: { type: String, required: true, trim: true },
  coordinates: {
    type: [coordinateSchema], default: [],
    validate: { validator: (a) => Array.isArray(a) && a.length >= 1, message: 'حداقل یک نقطه لازم است' },
  },
}, { _id: false });

const loadItemSchema = new mongoose.Schema({
  ID: { type: String, default: '1' },
  ProductId: { type: String, required: true },
  Wheight: { type: String, required: true },
  PackTypeId: { type: String, required: true },
  Description: { type: String, default: '' },
  BoxNum: { type: String, default: '1' },
  Name: { type: String, required: true },
}, { _id: false });

const barnameDataSchema = new mongoose.Schema({
  driverFirstName: { type: String, required: true, trim: true },
  driverLastName: { type: String, required: true, trim: true },
  driverMobile: { type: String, required: true, trim: true },
  driverNationalCode: { type: String, required: true, trim: true },

  senderFirstName: { type: String, required: true, trim: true },
  senderLastName: { type: String, required: true, trim: true },
  senderMobile: { type: String, required: true, trim: true },
  senderNationalCode: { type: String, required: true, trim: true },
  senderTelNumber: { type: String, required: true, trim: true },
  senderPostalCode: { type: String, required: true, trim: true },

  receiverFirstName: { type: String, required: true, trim: true },
  receiverLastName: { type: String, required: true, trim: true },
  receiverMobile: { type: String, required: true, trim: true },
  receiverNationalCode: { type: String, required: true, trim: true },
  receiverTelNumber: { type: String, required: true, trim: true },
  receiverPostalCode: { type: String, required: true, trim: true },

  source: { type: locationSchema, required: true },
  destination: { type: locationSchema, required: true },

  t1: { type: String, required: true, trim: true },
  t2: { type: String, required: true, trim: true },
  t3: { type: String, required: true, trim: true },
  t4: { type: String, required: true, trim: true },
  truckId: { type: Number, default: 0 },
  
  rent: { type: String, required: true, trim: true },
  preRent: { type: String, default: '0', trim: true },
  postRent: { type: String, required: true, trim: true },
  value: { type: String, required: true, trim: true },

  loadList: { type: [loadItemSchema], default: [] },
  SendSMS: { type: Boolean, default: true },
  IsCompanySender: { type: Boolean, default: false },
  IsCompanyReceiver: { type: Boolean, default: false },
}, { _id: false });

// ─── اضافه شدن 'in_trip' ───
export const DRIVER_STATUSES = [
  'pending', 'queued', 'running', 'awaiting_otp', 'verifying',
  'success', 'failed', 'locked', 'blocked', 'in_trip',
];

const driverSchema = new mongoose.Schema({
  nationalCode: { type: String, required: true, unique: true, trim: true },
  password: { type: String, required: true },
  barnameData: { type: barnameDataSchema, default: null },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  groupId: { type: mongoose.Schema.Types.ObjectId, ref: 'DriverGroup', default: null, index: true },
  isActive: { type: Boolean, default: true },

  botStatus: { type: String, enum: DRIVER_STATUSES, default: 'pending', index: true },

  documentId: { type: String, default: null },
  otpRequestedAt: { type: Date, default: null },
  otpExpiresAt: { type: Date, default: null },

  lockedUntil: { type: Date, default: null },
  lockReason: { type: String, default: null },

  lastStage: { type: String, default: null },
  lastError: { type: String, default: null },
  lastWarning: { type: String, default: null },
  submissionMode: { type: String, enum: ['auto', 'manual', null], default: null },
  attemptCount: { type: Number, default: 0 },
  lastAttemptAt: { type: Date, default: null },

  // سهمیه OTP (آینه نمایشی از ربات)
  otpRequestsToday: { type: Number, default: 0 },
  otpDailyLimit: { type: Number, default: 2 },
  otpWrongCount: { type: Number, default: 0 },
  quotaResetAt: { type: Date, default: null },
  isOtpNeeded: { type: Boolean, default: null },
  otpVerifiedAt: { type: Date, default: null },

  // ─── مسدودسازی ۲۴ ساعته ───
  blockedAt: { type: Date, default: null },
  manualOnly: { type: Boolean, default: false },

  // ─── شمارنده پایدار OTP (منبع حقیقت — روز تهران) ───
  otpRequestDay: { type: String, default: '' },
  otpReqCount: { type: Number, default: 0 },
  otpUnfulfilledToday: { type: Number, default: 0 },
  otpWrongToday: { type: Number, default: 0 },

    // ─── شمارنده واحد خطای OTP (منبع تصمیم‌گیری) ───
  otpFailureCount: { type: Number, default: 0 },
  otpFailureDay: { type: String, default: '' },

  // ─── سقف ارسال روزانه (کنترل کاربر) ───
  dailySendLimit: { type: Number, default: 0 },
  dailySendCount: { type: Number, default: 0 },
  dailySendDay: { type: String, default: '' },

  otpSource: { type: String, enum: ['auto', 'manual', null], default: null },
  otpAttempts: { type: Number, default: 0 },
  otpAutoDocId: { type: String, default: null },
  otpDetectedCode: { type: String, default: null },
  otpDetectedAt: { type: Date, default: null },
  otpSubmittedDocId: { type: String, default: null },

  trackingCode: { type: String, default: null },
  sentAt: { type: Date, default: null },

  // ═══════════ فیلدهای جدید: چرخه سفر (Trip Cycle) ═══════════
  tripEndAt: { type: Date, default: null },            // زمان پایان سفر
  tripStartedAt: { type: Date, default: null },         // زمان شروع سفر
  tripDistanceKm: { type: Number, default: 0 },         // فاصله کیلومتر
  tripDurationMinutes: { type: Number, default: 0 },    // مدت سفر (دقیقه)
  tripMode: { type: String, enum: ['forward', 'return', null], default: null }, // رفت یا برگشت
}, { timestamps: true });

driverSchema.index({ userId: 1, createdAt: -1 });
driverSchema.index({ userId: 1, botStatus: 1 });
driverSchema.index({ botStatus: 1, tripEndAt: 1 });  // برای checkExpiredTrips

export const DriverModel = mongoose.models.Driver || mongoose.model('Driver', driverSchema);