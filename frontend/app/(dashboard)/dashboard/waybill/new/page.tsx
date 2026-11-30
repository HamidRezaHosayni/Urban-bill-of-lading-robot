'use client';

import { useState } from 'react';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import { toast } from 'sonner';
import dynamic from 'next/dynamic';
import {
  UserPlus,
  FileText,
  Truck,
  MapPin,
  Package,
  Wallet,
  Plus,
  Trash2,
  Loader2,
  Bot,
  PenTool,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { api } from '@/services/api';
import type { Coordinate } from '@/components/map/LocationPicker';

// بارگذاری نقشه فقط در سمت کلاینت
const LocationPicker = dynamic(
  () => import('@/components/map/LocationPicker'),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 w-full rounded-xl bg-slate-200/50 dark:bg-slate-800/50 border border-slate-300/60 dark:border-white/10 flex items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    ),
  }
);

// ─────────── SectionCard (کارت معمولی، بدون dropdown) ───────────
interface SectionCardProps {
  title: string;
  icon: React.ElementType;
  iconColor: string;
  badge?: string | number;
  children: React.ReactNode;
}

function SectionCard({
  title,
  icon: Icon,
  iconColor,
  badge,
  children,
}: SectionCardProps) {
  return (
    <section className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 p-4">
      <h2 className="text-base font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
        <Icon className={`h-5 w-5 ${iconColor}`} />
        {title}
        {badge !== undefined && (
          <span className="text-xs bg-blue-500/15 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full font-medium">
            {badge}
          </span>
        )}
      </h2>
      {children}
    </section>
  );
}

// ─────────── Field (کامپوننت فیلد ورودی) ───────────
interface FieldProps {
  name: string;
  label: string;
  type?: string;
  dir?: 'rtl' | 'ltr';
  max?: number;
  placeholder?: string;
  hint?: string;
  formik: any;
}

function Field({ name, label, type = 'text', dir = 'rtl', max, placeholder, hint, formik }: FieldProps) {
  // پشتیبانی از فیلدهای تو در تو مثل source.address
  const getValue = () => {
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      return formik.values[parent]?.[child] ?? '';
    }
    return formik.values[name] ?? '';
  };

  const getError = () => {
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      return formik.errors[parent]?.[child];
    }
    return formik.errors[name];
  };

  const getTouched = () => {
    if (name.includes('.')) {
      const [parent, child] = name.split('.');
      return formik.touched[parent]?.[child];
    }
    return formik.touched[name];
  };

  const hasError = getTouched() && getError();

  return (
    <div>
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
        {label}
      </label>
      <input
        type={type}
        name={name}
        maxLength={max}
        dir={dir}
        placeholder={placeholder}
        value={getValue()}
        onChange={formik.handleChange}
        onBlur={formik.handleBlur}
        className={`w-full rounded-lg bg-slate-100/80 dark:bg-slate-950/80 py-2 px-3 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 border shadow-inner outline-none transition-all ${
          hasError
            ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20'
            : 'border-slate-200 dark:border-white/10 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
        }`}
      />
      {hint && (
        <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-400">{hint}</p>
      )}
      {hasError && (
        <p className="mt-1 text-[11px] text-rose-600 dark:text-rose-400">
          {String(getError())}
        </p>
      )}
    </div>
  );
}

// ─────────── Schema Yup ───────────
const coordinateSchema = Yup.object({
  lat: Yup.number().required(),
  lng: Yup.number().required(),
});

const locationSchema = Yup.object({
  address: Yup.string().trim().required('آدرس الزامی است'),
  cityName: Yup.string().trim().required('نام شهر الزامی است'),
  cityId: Yup.number().required('شناسه شهر الزامی است'),
  postalCode: Yup.string()
    .matches(/^\d{10}$/, 'کد پستی باید ۱۰ رقم باشد')
    .required('کد پستی الزامی است'),
  coordinates: Yup.array()
    .of(coordinateSchema)
    .min(1, 'حداقل یک نقطه روی نقشه انتخاب کنید')
    .required('مختصات الزامی است'),
});

const loadItemSchema = Yup.object({
  ID: Yup.string(),
  ProductId: Yup.string().required('شناسه محصول الزامی است'),
  Wheight: Yup.string().required('وزن الزامی است'),
  PackTypeId: Yup.string().required('نوع بسته‌بندی الزامی است'),
  Description: Yup.string(),
  BoxNum: Yup.string(),
  Name: Yup.string().required('نام کالا الزامی است'),
});

const driverValidationSchema = Yup.object({
  nationalCode: Yup.string()
    .matches(/^\d{10}$/, 'کد ملی باید ۱۰ رقم باشد')
    .required('کد ملی الزامی است'),
  password: Yup.string().min(6, 'حداقل ۶ کاراکتر').required('الزامی است'),

  senderFirstName: Yup.string().trim().required('الزامی است'),
  senderLastName: Yup.string().trim().required('الزامی است'),
  senderMobile: Yup.string().matches(/^09\d{9}$/, 'نامعتبر').required('الزامی است'),
  senderNationalCode: Yup.string().matches(/^\d{10}$/, 'نامعتبر').required('الزامی است'),
  senderTelNumber: Yup.string().trim().required('الزامی است'),
  senderPostalCode: Yup.string().matches(/^\d{10}$/, 'نامعتبر').required('الزامی است'),

  receiverFirstName: Yup.string().trim().required('الزامی است'),
  receiverLastName: Yup.string().trim().required('الزامی است'),
  receiverMobile: Yup.string().matches(/^09\d{9}$/, 'نامعتبر').required('الزامی است'),
  receiverNationalCode: Yup.string().matches(/^\d{10}$/, 'نامعتبر').required('الزامی است'),
  receiverTelNumber: Yup.string().trim().required('الزامی است'),
  receiverPostalCode: Yup.string().matches(/^\d{10}$/, 'نامعتبر').required('الزامی است'),

  driverNationalCode: Yup.string().matches(/^\d{10}$/, 'نامعتبر').required('الزامی است'),

  source: locationSchema,
  destination: locationSchema,

  t1: Yup.string().trim().required('الزامی است'),
  t2: Yup.string().trim().required('الزامی است'),
  t3: Yup.string().trim().required('الزامی است'),
  t4: Yup.string().trim().required('الزامی است'),
  truckId: Yup.number().required('الزامی است'),

  rent: Yup.string().trim().required('الزامی است'),
  preRent: Yup.string().trim().default('0'),
  postRent: Yup.string().trim().required('الزامی است'),
  value: Yup.string().trim().required('الزامی است'),

  loadList: Yup.array().of(loadItemSchema).min(1, 'حداقل یک کالا').required('الزامی است'),
});

// ─────────── مقادیر اولیه ───────────
const initialValues = {
  nationalCode: '',
  password: '',
  senderFirstName: '',
  senderLastName: '',
  senderMobile: '',
  senderNationalCode: '',
  senderTelNumber: '',
  senderPostalCode: '',
  receiverFirstName: '',
  receiverLastName: '',
  receiverMobile: '',
  receiverNationalCode: '',
  receiverTelNumber: '',
  receiverPostalCode: '',
  driverNationalCode: '',
  source: {
    address: '',
    cityName: '',
    cityId: 0,
    postalCode: '',
    coordinates: [] as Coordinate[],
  },
  destination: {
    address: '',
    cityName: '',
    cityId: 0,
    postalCode: '',
    coordinates: [] as Coordinate[],
  },
  t1: '',
  t2: '',
  t3: '',
  t4: '',
  truckId: 0,
  rent: '',
  preRent: '0',
  postRent: '',
  value: '',
  loadList: [
    {
      ID: '1',
      ProductId: '',
      Wheight: '',
      PackTypeId: '',
      Description: '',
      BoxNum: '1',
      Name: '',
    },
  ],
};

// ─────────── کامپوننت اصلی صفحه ───────────
export default function NewWaybillPage() {
  const [activeTab, setActiveTab] = useState<'driver' | 'manual'>('driver');
  const [isFormOpen, setIsFormOpen] = useState(false); // فقط یک state برای کل فرم

  const formik = useFormik({
    initialValues,
    validationSchema: driverValidationSchema,
    onSubmit: async (values, { setSubmitting }) => {
      try {
        const response = await api.post('/driver', {
          nationalCode: values.nationalCode,
          password: values.password,
          barnameData: {
            senderFirstName: values.senderFirstName,
            senderLastName: values.senderLastName,
            senderMobile: values.senderMobile,
            senderNationalCode: values.senderNationalCode,
            senderTelNumber: values.senderTelNumber,
            senderPostalCode: values.senderPostalCode,
            receiverFirstName: values.receiverFirstName,
            receiverLastName: values.receiverLastName,
            receiverMobile: values.receiverMobile,
            receiverNationalCode: values.receiverNationalCode,
            receiverTelNumber: values.receiverTelNumber,
            receiverPostalCode: values.receiverPostalCode,
            driverNationalCode: values.driverNationalCode,
            source: values.source,
            destination: values.destination,
            t1: values.t1,
            t2: values.t2,
            t3: values.t3,
            t4: values.t4,
            truckId: values.truckId,
            rent: values.rent,
            preRent: values.preRent,
            postRent: values.postRent,
            value: values.value,
            loadList: values.loadList,
          },
        });

        if (response.data.success) {
          toast.success('راننده با موفقیت ثبت شد.');
          formik.resetForm();
          setIsFormOpen(false); // بستن فرم پس از ثبت موفق
        }
      } catch (error: any) {
        toast.error(
          error.response?.data?.message || 'خطا در ثبت. لطفاً دوباره تلاش کنید.'
        );
      } finally {
        setSubmitting(false);
      }
    },
  });

  const addLoadItem = () => {
    formik.setFieldValue('loadList', [
      ...formik.values.loadList,
      {
        ID: String(formik.values.loadList.length + 1),
        ProductId: '',
        Wheight: '',
        PackTypeId: '',
        Description: '',
        BoxNum: '1',
        Name: '',
      },
    ]);
  };

  const removeLoadItem = (index: number) => {
    if (formik.values.loadList.length === 1) {
      toast.warning('حداقل یک کالا باید باقی بماند.');
      return;
    }
    formik.setFieldValue(
      'loadList',
      formik.values.loadList.filter((_, i) => i !== index)
    );
  };

  const handleResetForm = () => {
    formik.resetForm();
    toast.info('فرم پاک شد.');
  };

  return (
    <div className="space-y-5">
      {/* هدر صفحه */}
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">
          ثبت بارنامه جدید
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          اطلاعات بارنامه را وارد کنید تا توسط ربات یا به صورت دستی ثبت شود.
        </p>
      </div>

      {/* تب‌ها */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-white/10">
        <button
          type="button"
          onClick={() => setActiveTab('driver')}
          className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'driver'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <Bot className="h-4 w-4" />
          <span>ثبت راننده</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('manual')}
          className={`flex items-center gap-2 px-5 py-2.5 text-sm font-medium border-b-2 transition-colors cursor-pointer ${
            activeTab === 'manual'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <PenTool className="h-4 w-4" />
          <span>ثبت دستی بارنامه</span>
        </button>
      </div>

      {activeTab === 'driver' ? (
        /* ─────────── Dropdown اصلی: کل فرم داخل یک کارت ─────────── */
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 overflow-hidden">
          {/* هدر قابل کلیک Dropdown */}
          <button
            type="button"
            onClick={() => setIsFormOpen(!isFormOpen)}
            className="w-full flex items-center justify-between gap-3 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
                <Bot className="h-5 w-5" />
              </div>
              <div className="text-right">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  فرم ثبت راننده جدید
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isFormOpen
                    ? 'برای بستن فرم کلیک کنید'
                    : 'برای باز کردن فرم و ثبت راننده کلیک کنید'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {formik.values.nationalCode && (
                <span className="text-xs bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-medium hidden sm:inline">
                  {formik.values.nationalCode}
                </span>
              )}
              {isFormOpen ? (
                <ChevronUp className="h-5 w-5 text-slate-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-slate-400" />
              )}
            </div>
          </button>

          {/* محتوای فرم (فقط وقتی باز است نمایش داده می‌شود) */}
          {isFormOpen && (
            <form onSubmit={formik.handleSubmit} className="border-t border-slate-100 dark:border-white/5 p-4 space-y-4">
              {/* ۱. اطلاعات حساب راننده */}
              <SectionCard
                title="اطلاعات حساب راننده"
                icon={UserPlus}
                iconColor="text-blue-600 dark:text-blue-400"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field
                    name="nationalCode"
                    label="کد ملی راننده"
                    dir="ltr"
                    max={10}
                    placeholder="0012345678"
                    formik={formik}
                  />
                  <Field
                    name="password"
                    label="رمز عبور سامانه بارنامه"
                    dir="ltr"
                    placeholder="حداقل ۶ کاراکتر"
                    hint="⚠️ این رمز برای لاگین خودکار ربات در سامانه مرکزی استفاده می‌شود"
                    formik={formik}
                  />
                </div>
              </SectionCard>

              {/* ۲. فرستنده */}
              <SectionCard
                title="اطلاعات فرستنده"
                icon={UserPlus}
                iconColor="text-emerald-600 dark:text-emerald-400"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <Field name="senderFirstName" label="نام" placeholder="نام فرستنده" formik={formik} />
                  <Field name="senderLastName" label="نام خانوادگی" placeholder="نام خانوادگی" formik={formik} />
                  <Field name="senderMobile" label="موبایل" type="tel" dir="ltr" max={11} placeholder="09123456789" formik={formik} />
                  <Field name="senderNationalCode" label="کد ملی" dir="ltr" max={10} placeholder="0012345678" formik={formik} />
                  <Field name="senderTelNumber" label="تلفن" type="tel" dir="ltr" placeholder="02100000000" formik={formik} />
                  <Field name="senderPostalCode" label="کد پستی" dir="ltr" max={10} placeholder="1234567890" formik={formik} />
                </div>
              </SectionCard>

              {/* ۳. گیرنده */}
              <SectionCard
                title="اطلاعات گیرنده"
                icon={UserPlus}
                iconColor="text-purple-600 dark:text-purple-400"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  <Field name="receiverFirstName" label="نام" placeholder="نام گیرنده" formik={formik} />
                  <Field name="receiverLastName" label="نام خانوادگی" placeholder="نام خانوادگی" formik={formik} />
                  <Field name="receiverMobile" label="موبایل" type="tel" dir="ltr" max={11} placeholder="09123456789" formik={formik} />
                  <Field name="receiverNationalCode" label="کد ملی" dir="ltr" max={10} placeholder="0012345678" formik={formik} />
                  <Field name="receiverTelNumber" label="تلفن" type="tel" dir="ltr" placeholder="02100000000" formik={formik} />
                  <Field name="receiverPostalCode" label="کد پستی" dir="ltr" max={10} placeholder="1234567890" formik={formik} />
                </div>
              </SectionCard>

              {/* ۴. کد ملی راننده در بارنامه */}
              <SectionCard
                title="کد ملی راننده در بارنامه"
                icon={Truck}
                iconColor="text-amber-600 dark:text-amber-400"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <Field
                    name="driverNationalCode"
                    label="کد ملی راننده"
                    dir="ltr"
                    max={10}
                    placeholder="0012345678"
                    formik={formik}
                  />
                </div>
              </SectionCard>

              {/* ۵. مبدأ */}
              <SectionCard
                title="مبدأ بارگیری"
                icon={MapPin}
                iconColor="text-emerald-600 dark:text-emerald-400"
                badge={
                  formik.values.source.coordinates.length > 0
                    ? `${formik.values.source.coordinates.length} نقطه`
                    : undefined
                }
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="md:col-span-2">
                      <Field name="source.address" label="آدرس کامل" placeholder="تهران، ونک، خیابان..." formik={formik} />
                    </div>
                    <Field name="source.cityName" label="نام شهر" placeholder="تهران" formik={formik} />
                    <Field name="source.cityId" label="شناسه شهر (cityId)" type="number" dir="ltr" placeholder="1" formik={formik} />
                    <div className="md:col-span-2">
                      <Field name="source.postalCode" label="کد پستی" dir="ltr" max={10} placeholder="1234567890" formik={formik} />
                    </div>
                  </div>

                  <LocationPicker
                    label="انتخاب محدوده یا نقطه مبدأ روی نقشه"
                    value={formik.values.source.coordinates}
                    onChange={(coords) => formik.setFieldValue('source.coordinates', coords)}
                    error={
                      formik.touched.source?.coordinates
                        ? (formik.errors.source?.coordinates as string)
                        : undefined
                    }
                  />
                </div>
              </SectionCard>

              {/* ۶. مقصد */}
              <SectionCard
                title="مقصد تخلیه"
                icon={MapPin}
                iconColor="text-rose-600 dark:text-rose-400"
                badge={
                  formik.values.destination.coordinates.length > 0
                    ? `${formik.values.destination.coordinates.length} نقطه`
                    : undefined
                }
              >
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div className="md:col-span-2">
                      <Field name="destination.address" label="آدرس کامل" placeholder="تهران، سرسبز، ایستگاه مترو..." formik={formik} />
                    </div>
                    <Field name="destination.cityName" label="نام شهر" placeholder="تهران" formik={formik} />
                    <Field name="destination.cityId" label="شناسه شهر (cityId)" type="number" dir="ltr" placeholder="14" formik={formik} />
                    <div className="md:col-span-2">
                      <Field name="destination.postalCode" label="کد پستی" dir="ltr" max={10} placeholder="1234567890" formik={formik} />
                    </div>
                  </div>

                  <LocationPicker
                    label="انتخاب محدوده یا نقطه مقصد روی نقشه"
                    value={formik.values.destination.coordinates}
                    onChange={(coords) => formik.setFieldValue('destination.coordinates', coords)}
                    error={
                      formik.touched.destination?.coordinates
                        ? (formik.errors.destination?.coordinates as string)
                        : undefined
                    }
                  />
                </div>
              </SectionCard>

              {/* ۷. پلاک */}
              <SectionCard
                title="اطلاعات پلاک خودرو"
                icon={Truck}
                iconColor="text-blue-600 dark:text-blue-400"
              >
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                  <Field name="t1" label="عدد ۱" dir="ltr" placeholder="16" formik={formik} />
                  <Field name="t2" label="حرف" dir="ltr" placeholder="32" formik={formik} />
                  <Field name="t3" label="عدد ۲" dir="ltr" placeholder="21" formik={formik} />
                  <Field name="t4" label="عدد ۳" dir="ltr" placeholder="297" formik={formik} />
                  <Field name="truckId" label="شناسه کامیون" type="number" dir="ltr" placeholder="16" formik={formik} />
                </div>
              </SectionCard>

              {/* ۸. مالی */}
              <SectionCard
                title="اطلاعات مالی"
                icon={Wallet}
                iconColor="text-emerald-600 dark:text-emerald-400"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  <Field name="rent" label="کرایه (ریال)" dir="ltr" placeholder="5000000" formik={formik} />
                  <Field name="preRent" label="پیش‌کرایه" dir="ltr" placeholder="0" formik={formik} />
                  <Field name="postRent" label="پس‌کرایه" dir="ltr" placeholder="5000000" formik={formik} />
                  <Field name="value" label="ارزش بار" dir="ltr" placeholder="100000000" formik={formik} />
                </div>
              </SectionCard>

              {/* ۹. کالا */}
              <SectionCard
                title="اطلاعات کالا"
                icon={Package}
                iconColor="text-purple-600 dark:text-purple-400"
                badge={formik.values.loadList.length}
              >
                <div className="flex justify-end mb-3">
                  <button
                    type="button"
                    onClick={addLoadItem}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/20 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    افزودن کالا
                  </button>
                </div>

                <div className="space-y-3">
                  {formik.values.loadList.map((item, index) => (
                    <div
                      key={index}
                      className="rounded-xl bg-slate-50 dark:bg-slate-950/50 p-3 border border-slate-200 dark:border-white/5"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          کالای {index + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeLoadItem(index)}
                          className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
                        {[
                          { field: 'Name', label: 'نام کالا', dir: 'rtl' as const },
                          { field: 'ProductId', label: 'شناسه محصول', dir: 'ltr' as const },
                          { field: 'Wheight', label: 'وزن (kg)', dir: 'ltr' as const },
                          { field: 'PackTypeId', label: 'نوع بسته‌بندی', dir: 'ltr' as const },
                          { field: 'BoxNum', label: 'تعداد جعبه', dir: 'ltr' as const },
                          { field: 'Description', label: 'توضیحات', dir: 'rtl' as const },
                        ].map((f) => (
                          <div key={f.field}>
                            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                              {f.label}
                            </label>
                            <input
                              type="text"
                              name={`loadList.${index}.${f.field}`}
                              dir={f.dir}
                              value={(item as any)[f.field]}
                              onChange={formik.handleChange}
                              onBlur={formik.handleBlur}
                              className="w-full rounded-lg bg-white dark:bg-slate-900 py-1.5 px-2.5 text-xs border border-slate-200 dark:border-white/10 focus:border-blue-500 outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </SectionCard>

              {/* دکمه‌های ارسال و پاک کردن (داخل فرم و داخل Dropdown) */}
              <div className="flex justify-end gap-3 pt-2 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="flex items-center gap-2 rounded-lg bg-slate-100 dark:bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>پاک کردن فرم</span>
                </button>
                <button
                  type="submit"
                  disabled={formik.isSubmitting}
                  className="flex items-center gap-2 rounded-lg bg-gradient-to-b from-blue-500 to-blue-600 px-6 py-2.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-800 dark:border-b-blue-950 shadow-[0_10px_20px_-6px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {formik.isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>در حال ثبت...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      <span>ثبت راننده</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      ) : (
        /* تب دوم: ثبت دستی */
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 p-10 text-center">
          <FileText className="mx-auto h-14 w-14 text-slate-400 dark:text-slate-600 mb-3" />
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2">
            ثبت دستی بارنامه
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            این بخش برای ثبت دستی بارنامه بدون استفاده از ربات طراحی شده است.
            به‌زودی با فرم ساده‌تر و امکان دریافت کد رهگیری مستقیم فعال خواهد شد.
          </p>
        </div>
      )}
    </div>
  );
}