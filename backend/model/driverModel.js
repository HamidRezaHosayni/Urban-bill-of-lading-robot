import mongoose from 'mongoose';

// زیرمدل یک نقطه مختصات
const coordinateSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

// زیرمدل یک موقعیت (مبدأ یا مقصد)
// coordinates یک آرایه از نقاط است که می‌تواند یک نقطه (Marker)،
// مستطیل (4 نقطه)، یا چندضلعی (N نقطه) باشد.
const locationSchema = new mongoose.Schema(
  {
    address: { type: String, required: true, trim: true },
    cityName: { type: String, required: true, trim: true },
    cityId: { type: Number, required: true },
    postalCode: { type: String, required: true, trim: true },
    coordinates: {
      type: [coordinateSchema],
      default: [],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 1,
        message: 'حداقل یک نقطه مختصات باید انتخاب شود',
      },
    },
  },
  { _id: false }
);

// زیرمدل آیتم کالا
const loadItemSchema = new mongoose.Schema(
  {
    ID: { type: String, default: '1' },
    ProductId: { type: String, required: true },
    Wheight: { type: String, required: true },
    PackTypeId: { type: String, required: true },
    Description: { type: String, default: '' },
    BoxNum: { type: String, default: '1' },
    Name: { type: String, required: true },
  },
  { _id: false }
);

// زیرمدل اطلاعات بارنامه
const barnameDataSchema = new mongoose.Schema(
  {
    // فرستنده
    senderFirstName: { type: String, required: true, trim: true },
    senderLastName: { type: String, required: true, trim: true },
    senderMobile: { type: String, required: true, trim: true },
    senderNationalCode: { type: String, required: true, trim: true },
    senderTelNumber: { type: String, required: true, trim: true },
    senderPostalCode: { type: String, required: true, trim: true },

    // گیرنده
    receiverFirstName: { type: String, required: true, trim: true },
    receiverLastName: { type: String, required: true, trim: true },
    receiverMobile: { type: String, required: true, trim: true },
    receiverNationalCode: { type: String, required: true, trim: true },
    receiverTelNumber: { type: String, required: true, trim: true },
    receiverPostalCode: { type: String, required: true, trim: true },

    // راننده
    driverNationalCode: { type: String, required: true, trim: true },

    // مبدأ (آبجکت کامل با مختصات آرایه‌ای)
    source: { type: locationSchema, required: true },

    // مقصد (آبجکت کامل با مختصات آرایه‌ای)
    destination: { type: locationSchema, required: true },

    // پلاک
    t1: { type: String, required: true, trim: true },
    t2: { type: String, required: true, trim: true },
    t3: { type: String, required: true, trim: true },
    t4: { type: String, required: true, trim: true },
    truckId: { type: Number, required: true },

    // مالی
    rent: { type: String, required: true, trim: true },
    preRent: { type: String, default: '0', trim: true },
    postRent: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },

    // کالا
    loadList: { type: [loadItemSchema], default: [] },
  },
  { _id: false }
);

// مدل اصلی راننده
const driverSchema = new mongoose.Schema(
  {
    nationalCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    // ⚠️ پسورد به صورت plain ذخیره می‌شود
    // زیرا ربات Playwright برای لاگین در سامانه barname.utcms.ir
    // به خودِ پسورد نیاز دارد (نه hash آن).
    password: {
      type: String,
      required: true,
    },
    barnameData: {
      type: barnameDataSchema,
      default: null,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    // وضعیت ربات: pending | running | success | failed
    botStatus: {
      type: String,
      enum: ['pending', 'running', 'success', 'failed'],
      default: 'pending',
    },
    trackingCode: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

// ⚠️ هش کردن پسورد حذف شد.
// ربات باید پسورد خام را برای لاگین در سامانه دولتی داشته باشد.

export const DriverModel =
  mongoose.models.Driver || mongoose.model('Driver', driverSchema);