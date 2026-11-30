import { z } from 'zod';

// یک نقطه مختصات
const coordinateSchema = z.object({
  lat: z.number({ invalid_type_error: 'عرض جغرافیایی باید عدد باشد' }),
  lng: z.number({ invalid_type_error: 'طول جغرافیایی باید عدد باشد' }),
});

// یک موقعیت (مبدأ یا مقصد) - با آرایه مختصات
const locationSchema = z.object({
  address: z.string().trim().min(1, 'آدرس الزامی است'),
  cityName: z.string().trim().min(1, 'نام شهر الزامی است'),
  cityId: z.number({ invalid_type_error: 'شناسه شهر باید عدد باشد' }),
  postalCode: z
    .string()
    .trim()
    .length(10, 'کد پستی باید ۱۰ رقم باشد')
    .regex(/^\d{10}$/, 'کد پستی فقط عدد است'),
  coordinates: z
    .array(coordinateSchema)
    .min(1, 'حداقل یک نقطه روی نقشه انتخاب کنید'),
});

const loadItemSchema = z.object({
  ID: z.string().optional().default('1'),
  ProductId: z.string().min(1, 'شناسه محصول الزامی است'),
  Wheight: z.string().min(1, 'وزن الزامی است'),
  PackTypeId: z.string().min(1, 'نوع بسته‌بندی الزامی است'),
  Description: z.string().optional().default(''),
  BoxNum: z.string().optional().default('1'),
  Name: z.string().min(1, 'نام کالا الزامی است'),
});

export const driverSchema = z.object({
  nationalCode: z
    .string()
    .trim()
    .length(10, 'کد ملی راننده باید دقیقاً ۱۰ رقم باشد')
    .regex(/^\d{10}$/, 'کد ملی فقط باید شامل اعداد باشد'),
  password: z.string().min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد'),
  barnameData: z.object({
    senderFirstName: z.string().trim().min(1, 'نام فرستنده الزامی است'),
    senderLastName: z.string().trim().min(1, 'نام خانوادگی فرستنده الزامی است'),
    senderMobile: z
      .string()
      .trim()
      .regex(/^09\d{9}$/, 'شماره موبایل فرستنده نامعتبر است'),
    senderNationalCode: z
      .string()
      .trim()
      .length(10, 'کد ملی فرستنده باید ۱۰ رقم باشد'),
    senderTelNumber: z.string().trim().min(1, 'تلفن فرستنده الزامی است'),
    senderPostalCode: z
      .string()
      .trim()
      .length(10, 'کد پستی فرستنده باید ۱۰ رقم باشد'),

    receiverFirstName: z.string().trim().min(1, 'نام گیرنده الزامی است'),
    receiverLastName: z.string().trim().min(1, 'نام خانوادگی گیرنده الزامی است'),
    receiverMobile: z
      .string()
      .trim()
      .regex(/^09\d{9}$/, 'شماره موبایل گیرنده نامعتبر است'),
    receiverNationalCode: z
      .string()
      .trim()
      .length(10, 'کد ملی گیرنده باید ۱۰ رقم باشد'),
    receiverTelNumber: z.string().trim().min(1, 'تلفن گیرنده الزامی است'),
    receiverPostalCode: z
      .string()
      .trim()
      .length(10, 'کد پستی گیرنده باید ۱۰ رقم باشد'),

    driverNationalCode: z
      .string()
      .trim()
      .length(10, 'کد ملی راننده در بارنامه باید ۱۰ رقم باشد'),

    source: locationSchema,
    destination: locationSchema,

    t1: z.string().trim().min(1, 'بخش اول پلاک الزامی است'),
    t2: z.string().trim().min(1, 'بخش دوم پلاک الزامی است'),
    t3: z.string().trim().min(1, 'بخش سوم پلاک الزامی است'),
    t4: z.string().trim().min(1, 'بخش چهارم پلاک الزامی است'),
    truckId: z.number({ invalid_type_error: 'شناسه کامیون باید عدد باشد' }),

    rent: z.string().trim().min(1, 'کرایه الزامی است'),
    preRent: z.string().trim().default('0'),
    postRent: z.string().trim().min(1, 'پس‌کرایه الزامی است'),
    value: z.string().trim().min(1, 'ارزش بار الزامی است'),

    loadList: z
      .array(loadItemSchema)
      .min(1, 'حداقل یک کالا باید وارد شود'),
  }),
});

export const updateDriverSchema = driverSchema.partial();

// استخراج مختصات مرکزی از یک آرایه نقاط (برای نمایش در نقشه هنگام edit)
export const getCenterOfCoordinates = (coords) => {
  if (!coords || coords.length === 0) return [35.6892, 51.389];
  const sum = coords.reduce(
    (acc, c) => ({ lat: acc.lat + c.lat, lng: acc.lng + c.lng }),
    { lat: 0, lng: 0 }
  );
  return [sum.lat / coords.length, sum.lng / coords.length];
};