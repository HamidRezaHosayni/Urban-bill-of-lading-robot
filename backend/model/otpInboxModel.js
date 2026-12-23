import mongoose from 'mongoose';

const otpInboxSchema = new mongoose.Schema(
  {
    unicid: { type: String, required: true, unique: true, index: true },
    provider: { type: String, enum: ['url', 'soap'], default: 'url' },
    from: { type: String, required: true },
    fromKey: { type: String, required: true, index: true },
    rawDate: { type: String, default: '' },
    receivedAt: { type: Date, required: true, index: true },
    text: { type: String, default: '' },
    code: { type: String, default: null },
    attempted: { type: Boolean, default: false, index: true },
    attemptedAt: { type: Date, default: null },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
    nationalCode: { type: String, default: null },
    documentId: { type: String, default: null },
    status: { type: String, enum: ['stored', 'matched', 'verified', 'failed', 'ignored'], default: 'stored' },
    message: { type: String, default: '' },
  },
  { timestamps: true }
);

otpInboxSchema.index({ fromKey: 1, receivedAt: -1 });
otpInboxSchema.index({ createdAt: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });

export const OtpInboxModel = mongoose.models.OtpInbox || mongoose.model('OtpInbox', otpInboxSchema);