import mongoose from 'mongoose';

const driverGroupSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 40 },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

driverGroupSchema.index({ userId: 1, name: 1 }, { unique: true });

export const DriverGroupModel =
  mongoose.models.DriverGroup || mongoose.model('DriverGroup', driverGroupSchema);