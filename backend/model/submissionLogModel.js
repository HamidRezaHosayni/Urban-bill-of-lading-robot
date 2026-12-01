import mongoose from 'mongoose';

const submissionLogSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    driverId: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', required: true, index: true },
    driverName: { type: String, default: '' },
    nationalCode: { type: String, default: '' },
    mode: { type: String, enum: ['auto', 'manual'], default: 'manual' },
    ok: { type: Boolean, default: false },
    stage: { type: String, default: null },
    status: { type: String, default: null },
    message: { type: String, default: '' },
    documentId: { type: String, default: null },
    trackingCode: { type: String, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: null },
  },
  { timestamps: true }
);

submissionLogSchema.index({ userId: 1, createdAt: -1 });

export const SubmissionLogModel =
  mongoose.models.SubmissionLog || mongoose.model('SubmissionLog', submissionLogSchema);