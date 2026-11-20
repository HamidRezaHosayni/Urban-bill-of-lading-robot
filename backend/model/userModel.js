import mongoose from 'mongoose';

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

    // نقش کاربر (فعلاً ۲ نقش: superadmin و admin)
    role: {
      type: String,
      enum: ['superadmin', 'admin'],
      default: 'admin',
    },

    // نوع اشتراک کاربر (۳ نوع اشتراک یا null در صورت نداشتن اشتراک)
    subscription: {
      type: String,
      enum: ['bronze', 'silver', 'gold', null],
      default: null,
    },

    // تاریخ ثبت‌نام کاربر
    registeredAt: {
      type: Date,
      default: Date.now,
    },

    // تاریخ خرید و تاریخ انقضای اشتراک (تا قبل از خرید اشتراک، مقدار آن null است)
    subscriptionPeriod: {
      type: subscriptionPeriodSchema,
      default: null,
    },

    // وضعیت فعال‌سازی حساب کاربری پس از تایید ایمیل
    isActive: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

export const UserModel = mongoose.model('User', userSchema);