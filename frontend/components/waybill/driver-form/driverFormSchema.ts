import * as Yup from 'yup';
import type { Driver, DriverFormValues, LoadItem } from '../types';
import { onlyDigits } from '../utils';

export type DriverFormMode = 'create' | 'edit' | 'submit';

export const emptyLoadItem = (id: string | number = '1'): LoadItem => ({
  ID: String(id),
  ProductId: '',
  Wheight: '',
  PackTypeId: '',
  PackTypeName: '',
  Description: '',
  BoxNum: '1',
  Name: '',
});

export const createEmptyDriverValues = (): DriverFormValues => ({
  // حساب کاربری
  nationalCode: '',
  password: '',

  // راننده
  driverFirstName: '',
  driverLastName: '',
  driverMobile: '',
  driverNationalCode: '',

  // فرستنده
  senderFirstName: '',
  senderLastName: '',
  senderMobile: '',
  senderNationalCode: '',
  senderTelNumber: '',
  senderPostalCode: '',

  // گیرنده
  receiverFirstName: '',
  receiverLastName: '',
  receiverMobile: '',
  receiverNationalCode: '',
  receiverTelNumber: '',
  receiverPostalCode: '',

  // مبدأ / مقصد
  source: { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] },
  destination: { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] },

  // پلاک
  t1: '',
  t2: '',
  t3: '',
  t4: '',

  // مالی
  rent: '',
  preRent: '0',
  postRent: '',
  value: '',

  // حمل
  shippingStartDate: '',   // تاریخ شروع حمل (YYYY/MM/DD)
  shippingStartTime: '',   // ساعت شروع حمل (HH:MM)

  // لیست کالا
  loadList: [emptyLoadItem(1)],

  // تنظیمات
  SendSMS: true,
  IsCompanySender: false,
  IsCompanyReceiver: false,
});

const emptyLocation = { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] };

export const driverToFormValues = (driver: Driver): DriverFormValues => {
  const b: any = driver.barnameData ?? {};
  return {
    ...createEmptyDriverValues(),
    ...b,
    nationalCode: driver.nationalCode ?? '',
    password: '',
    source: { ...emptyLocation, ...(b.source ?? {}) },
    destination: { ...emptyLocation, ...(b.destination ?? {}) },
    loadList: Array.isArray(b.loadList) && b.loadList.length ? b.loadList : [emptyLoadItem(1)],
    preRent: b.preRent ?? '0',
  };
};

// ─────────────────────────────────────────────────────
// توابع کمکی validation
// ─────────────────────────────────────────────────────

const digitsLen = (len: number, message: string) =>
  Yup.string().matches(new RegExp(`^\\d{${len}}$`), message);

const mobileRule = Yup.string()
  .matches(/^09\d{9}$/, 'شماره همراه نامعتبر است');

const requiredString = (label: string) =>
  Yup.string().trim().required(`${label} الزامی است`);

// تاریخ شمسی YYYY/MM/DD
const persianDateRule = Yup.string()
  .matches(/^\d{4}\/\d{2}\/\d{2}$/, 'تاریخ باید به فرمت YYYY/MM/DD باشد');

// ساعت HH:MM
const timeRule = Yup.string()
  .matches(/^\d{2}:\d{2}$/, 'ساعت باید به فرمت HH:MM باشد');

// ─────────────────────────────────────────────────────
// Schema مبدأ / مقصد — فقط شهر + مختصات اجباری
// ─────────────────────────────────────────────────────

const locationRule = Yup.object({
  address: Yup.string().trim(), // اختیاری
  cityName: Yup.string().trim().required('نام شهر الزامی است'),
  cityId: Yup.number().typeError('شناسه شهر باید عدد باشد').integer('نامعتبر'),
  postalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'),
  coordinates: Yup.array()
    .of(Yup.object({ lat: Yup.number().required(), lng: Yup.number().required() }))
    .min(1, 'حداقل یک نقطه روی نقشه انتخاب کنید')
    .required('مختصات الزامی است'),
});

// ─────────────────────────────────────────────────────
// Schema اصلی
// ─────────────────────────────────────────────────────

export const buildDriverSchema = (mode: DriverFormMode) =>
  Yup.object({
    // ─── حساب کاربری سامانه (اجباری) ───
    nationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد').required('کد ملی الزامی است'),
    password:
      mode === 'create'
        ? Yup.string().min(6, 'حداقل ۶ کاراکتر').required('رمز عبور الزامی است')
        : Yup.string().test('optional-length', 'حداقل ۶ کاراکتر', (v) => !v || v.length >= 6),

    // ─── مشخصات راننده (اجباری: کد ملی + نام + نام خانوادگی) ───
    driverFirstName: requiredString('نام راننده'),
    driverLastName: requiredString('نام خانوادگی راننده'),
    driverMobile: mobileRule, // اختیاری
    driverNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد').required('کد ملی راننده الزامی است'),

    // ─── مشخصات فرستنده (اجباری: نام + نام خانوادگی + موبایل) ───
    senderFirstName: requiredString('نام فرستنده'),
    senderLastName: requiredString('نام خانوادگی فرستنده'),
    senderMobile: mobileRule.required('موبایل فرستنده الزامی است'),
    senderNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'), // اختیاری
    senderTelNumber: Yup.string().trim(), // اختیاری
    senderPostalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'), // اختیاری

    // ─── مشخصات گیرنده (اجباری: نام + نام خانوادگی + موبایل) ───
    receiverFirstName: requiredString('نام گیرنده'),
    receiverLastName: requiredString('نام خانوادگی گیرنده'),
    receiverMobile: mobileRule.required('موبایل گیرنده الزامی است'),
    receiverNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'), // اختیاری
    receiverTelNumber: Yup.string().trim(), // اختیاری
    receiverPostalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'), // اختیاری

    // ─── مبدأ / مقصد ───
    source: locationRule,
    destination: locationRule,

    // ─── پلاک خودرو (همه اجباری) ───
    t1: Yup.string().trim().matches(/^\d{1,2}$/, 'عدد ۱ تا ۲ رقم').required('الزامی است'),
    t2: Yup.string().trim().matches(/^\d{1,2}$/, 'عدد ۱ تا ۲ رقم').required('الزامی است'),
    t3: Yup.string().trim().matches(/^([1-9]|[12][0-9]|3[0-2])$/, 'کد حرف باید ۱ تا ۳۲ باشد').required('الزامی است'),
    t4: Yup.string().trim().matches(/^\d{2,3}$/, 'کد ایران ۲ تا ۳ رقم').required('الزامی است'),

    // ─── مالی (اجباری: کرایه + ارزش بار) ───
    rent: Yup.string().matches(/^\d+$/, 'فقط عدد').required('کرایه الزامی است'),
    preRent: Yup.string().matches(/^\d*$/, 'فقط عدد'), // اختیاری
    postRent: Yup.string().matches(/^\d+$/, 'فقط عدد'), // اختیاری
    value: Yup.string().matches(/^\d+$/, 'فقط عدد').required('ارزش بار الزامی است'),

    // ─── حمل (اجباری: تاریخ + ساعت شروع) ───
    shippingStartDate: persianDateRule.required('تاریخ شروع حمل الزامی است'),
    shippingStartTime: timeRule.required('ساعت شروع حمل الزامی است'),

    // ─── لیست کالا ───
    loadList: Yup.array()
      .of(
        Yup.object({
          ID: Yup.string(),
          ProductId: Yup.string().trim().required('شناسه محصول الزامی است'),
          Wheight: Yup.string().trim().required('وزن الزامی است'),
          PackTypeId: Yup.string().trim().required('نوع بسته‌بندی الزامی است'),
          PackTypeName: Yup.string(),
          Description: Yup.string(),
          BoxNum: Yup.string().trim().required('تعداد بسته الزامی است'),
          Name: Yup.string().trim().required('نام کالا الزامی است'),
        })
      )
      .min(1, 'حداقل یک کالا')
      .required('الزامی است'),
  });

// ─────────────────────────────────────────────────────
// تبدیل به payload
// ─────────────────────────────────────────────────────

const cleanLocation = (loc: DriverFormValues['source']) => ({
  address: (loc.address || '').trim(),
  cityName: (loc.cityName || '').trim(),
  cityId: Number(loc.cityId) || 0,
  postalCode: onlyDigits(loc.postalCode || ''),
  coordinates: (loc.coordinates ?? []).map((c) => ({ lat: Number(c.lat), lng: Number(c.lng) })),
});

export const toDriverPayload = (values: DriverFormValues, mode: DriverFormMode) => {
  const payload: Record<string, any> = {
    nationalCode: onlyDigits(values.nationalCode),
    barnameData: {
      // راننده
      driverFirstName: (values.driverFirstName || '').trim(),
      driverLastName: (values.driverLastName || '').trim(),
      driverMobile: onlyDigits(values.driverMobile || ''),
      driverNationalCode: onlyDigits(values.driverNationalCode || ''),

      // فرستنده
      senderFirstName: (values.senderFirstName || '').trim(),
      senderLastName: (values.senderLastName || '').trim(),
      senderMobile: onlyDigits(values.senderMobile || ''),
      senderNationalCode: onlyDigits(values.senderNationalCode || ''),
      senderTelNumber: onlyDigits(values.senderTelNumber || ''),
      senderPostalCode: onlyDigits(values.senderPostalCode || ''),

      // گیرنده
      receiverFirstName: (values.receiverFirstName || '').trim(),
      receiverLastName: (values.receiverLastName || '').trim(),
      receiverMobile: onlyDigits(values.receiverMobile || ''),
      receiverNationalCode: onlyDigits(values.receiverNationalCode || ''),
      receiverTelNumber: onlyDigits(values.receiverTelNumber || ''),
      receiverPostalCode: onlyDigits(values.receiverPostalCode || ''),

      // مبدأ / مقصد
      source: cleanLocation(values.source),
      destination: cleanLocation(values.destination),

      // پلاک
      t1: (values.t1 || '').trim(),
      t2: (values.t2 || '').trim(),
      t3: (values.t3 || '').trim(),
      t4: (values.t4 || '').trim(),

      // مالی
      rent: onlyDigits(values.rent || ''),
      preRent: onlyDigits(values.preRent || '') || '0',
      postRent: onlyDigits(values.postRent || ''),
      value: onlyDigits(values.value || ''),

      // حمل
      shippingStartDate: values.shippingStartDate || '',
      shippingStartTime: values.shippingStartTime || '',

      // تنظیمات
      SendSMS: values.SendSMS !== false,
      IsCompanySender: values.IsCompanySender === true,
      IsCompanyReceiver: values.IsCompanyReceiver === true,

      // کالاها
      loadList: values.loadList.map((item, index) => ({
        ID: String(item.ID || index + 1),
        ProductId: String(item.ProductId || '').trim(),
        Wheight: String(item.Wheight || '').trim(),
        PackTypeId: String(item.PackTypeId || '').trim(),
        PackTypeName: String(item.PackTypeName || ''),
        Description: item.Description ?? '',
        BoxNum: String(item.BoxNum || '1'),
        Name: (item.Name || '').trim(),
      })),
    },
  };

  if (mode === 'create' || values.password) payload.password = values.password;
  return payload;
};