import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// زیرمدل تاریخ خرید و انقضای اشتراک
const subscriptionPeriodSchema = new mongoose.Schema(
  {
    purchasedAt: {
      type: Date,
      default: null,
    },
    expiresAt: {
      type: Date,
      default: null,
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },
    lastName: {
      type: String,
      required: true,
      trim: true,
    },
    nationalCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    mobile: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },

    // نقش کاربر (superadmin یا admin)
    role: {
      type: String,
      enum: ['superadmin', 'admin'],
      default: 'admin',
    },

    // نوع اشتراک کاربر
    subscription: {
      type: String,
      enum: ['bronze', 'silver', 'gold', null],
      default: null,
    },

    // تاریخ خرید و تاریخ انقضای اشتراک
    subscriptionPeriod: {
      type: subscriptionPeriodSchema,
      default: null,
    },

    // وضعیت فعال‌سازی حساب کاربری
    isActive: {
      type: Boolean,
      default: false,
    },
  },
  { 
    timestamps: true // این خط باعث ایجاد خودکار createdAt و updatedAt می‌شود
  }
);

// هش کردن پسورد قبل از ذخیره در دیتابیس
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

// متد برای مقایسه پسورد هنگام ورود
userSchema.methods.comparePassword = async function (candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

export const UserModel = mongoose.models.User || mongoose.model('User', userSchema);