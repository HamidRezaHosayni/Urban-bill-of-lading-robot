import mongoose from 'mongoose';

const systemLogSchema = new mongoose.Schema(
  {
    // روز به فرمت YYYY-MM-DD (برای گروه‌بندی و فیلتر سریع)
    day: { type: String, required: true, index: true },

    // ❌ index: true حذف شد — ایندکس TTL پایین، خودش این فیلد را پوشش می‌دهد
    timestamp: { type: Date, default: Date.now },

    level: {
      type: String,
      enum: ['info', 'success', 'warning', 'error'],
      default: 'info',
      index: true,
    },

    module: { type: String, default: 'system', index: true },
    action: { type: String, default: 'unknown' },

    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    userName: { type: String, default: null },

    message: { type: String, required: true },
    ip: { type: String, default: null },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: false, versionKey: false }
);

// ✅ تنها ایندکس روی timestamp = ایندکس TTL (حذف خودکار بعد ۷ روز)
systemLogSchema.index({ timestamp: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

// ایندکس‌های مرکب برای کوئری‌های صفحه تنظیمات
systemLogSchema.index({ day: 1, timestamp: -1 });
systemLogSchema.index({ day: 1, level: 1 });

export const SystemLogModel =
  mongoose.models.SystemLog || mongoose.model('SystemLog', systemLogSchema);