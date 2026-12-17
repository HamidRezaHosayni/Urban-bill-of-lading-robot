import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const subscriptionPeriodSchema = new mongoose.Schema(
  {
    purchasedAt: { type: Date, default: null },
    expiresAt: { type: Date, default: null },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    nationalCode: { type: String, required: true, unique: true, trim: true },
    mobile: { type: String, required: true, unique: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true },

    // ✅ فقط دو سطح: admin (تیم سیستم) و user (مشتری)
    role: {
      type: String,
      enum: ['admin', 'user'],
      default: 'user',
    },

    subscription: { type: String, enum: ['bronze', 'silver', 'gold', null], default: null },
    subscriptionPeriod: { type: subscriptionPeriodSchema, default: null },

    subscriptionPlan: {
      type: String,
      enum: ['1m', '2m', '3m', '1y', 'unlimited', null],
      default: null,
    },
    subscriptionActivatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    subscriptionActivatedAt: { type: Date, default: null },

    isActive: { type: Boolean, default: false },
  },
  { timestamps: true }
);

userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);