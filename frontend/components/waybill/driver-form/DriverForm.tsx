'use client';

import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useFormik } from 'formik';
import { toast } from 'sonner';
import {
  CheckCircle2, Loader2, MapPin, Package, RotateCcw, Send,
  ShieldCheck, Truck, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import { api } from '@/services/api';
import type { DriverFormValues } from '../types';
import { getIn } from '../utils';
import { buildDriverSchema, createEmptyDriverValues, toDriverPayload } from './driverFormSchema';
import type { DriverFormMode } from './driverFormSchema';
import FormField from './FormField';
import FormSection from './FormSection';
import LoadListEditor from './LoadListEditor';

function MapSkeleton() {
  return (
    <div className="flex h-64 w-full items-center justify-center rounded-xl border border-slate-300/60 bg-slate-200/50 dark:border-white/10 dark:bg-slate-800/50">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
    </div>
  );
}

const LocationPicker = dynamic(() => import('@/components/map/LocationPicker'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

interface DriverFormProps {
  mode: DriverFormMode;
  driverId?: string;
  initialValues?: DriverFormValues;
  onSuccess?: () => void;
  onCancel?: () => void;
  onValuesChange?: (values: DriverFormValues) => void;
}

export default function DriverForm({
  mode, driverId, initialValues, onSuccess, onCancel, onValuesChange,
}: DriverFormProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const submitCountRef = useRef(0);

  const formik = useFormik<DriverFormValues>({
    initialValues: initialValues ?? createEmptyDriverValues(),
    enableReinitialize: true,
    validationSchema: buildDriverSchema(mode),
    onSubmit: async (values, { setSubmitting, setFieldError, resetForm }) => {
      try {
        const payload = toDriverPayload(values, mode);

        if (mode === 'create') {
          await api.post('/driver', payload);
          toast.success('راننده با موفقیت ثبت شد.');
          resetForm();
        } else if (mode === 'edit') {
          await api.put(`/driver/${driverId}`, payload);
          toast.success('اطلاعات راننده به‌روزرسانی شد.');
        } else {
          // حالت ارسال: ذخیره ویرایش‌ها سپس ورود به صف ربات
          await api.put(`/driver/${driverId}`, payload);
          const res = await api.post(`/waybill/submit/${driverId}`, {});
          toast.success(res.data?.message || 'در صف ارسال بارنامه قرار گرفت.');
        }

        onSuccess?.();
      } catch (error: any) {
        if (error?.response?.status === 409 && mode !== 'submit') {
          setFieldError('nationalCode', 'این کد ملی قبلاً ثبت شده است');
        }
        toast.error(error?.response?.data?.message || 'خطا در ثبت اطلاعات.');
      } finally {
        setSubmitting(false);
      }
    },
  });

  const prevNationalCode = useRef(formik.values.nationalCode);

  useEffect(() => { onValuesChange?.(formik.values); }, [formik.values, onValuesChange]);

  useEffect(() => {
    if (mode !== 'create') return;
    const nc = formik.values.nationalCode;
    if (nc !== prevNationalCode.current) {
      const current = formik.values.driverNationalCode;
      if (!current || current === prevNationalCode.current) formik.setFieldValue('driverNationalCode', nc);
      prevNationalCode.current = nc;
    }
  }, [formik.values.nationalCode, mode, formik]);

  useEffect(() => {
    if (formik.submitCount > submitCountRef.current) {
      submitCountRef.current = formik.submitCount;
      if (Object.keys(formik.errors).length > 0) {
        toast.error('لطفاً خطاهای مشخص‌شده در فرم را برطرف کنید.');
        requestAnimationFrame(() => {
          rootRef.current?.querySelector('[data-error="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
      }
    }
  }, [formik.submitCount, formik.errors]);

  const mapError = (key: 'source' | 'destination') => {
    const touched = getIn(formik.touched, `${key}.coordinates`);
    const error = getIn(formik.errors, `${key}.coordinates`);
    return touched && typeof error === 'string' ? error : undefined;
  };

  const pointsBadge = (key: 'source' | 'destination') =>
    formik.values[key].coordinates.length > 0 ? `${formik.values[key].coordinates.length} نقطه` : undefined;

  const submitLabel = mode === 'create' ? 'ثبت راننده' : mode === 'edit' ? 'ذخیره تغییرات' : 'ارسال به ربات';

  return (
    <div ref={rootRef} className="space-y-4">
      <FormSection title="حساب کاربری سامانه" icon={ShieldCheck} iconColor="text-blue-600 dark:text-blue-400">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <FormField formik={formik} name="nationalCode" label="کد ملی (نام کاربری سامانه)" format="digits" maxLength={10} placeholder="0012345678" />
          <FormField
            formik={formik}
            name="password"
            label={mode === 'create' ? 'رمز عبور سامانه بارنامه' : 'رمز عبور جدید (اختیاری)'}
            type="password"
            dir="ltr"
            placeholder={mode === 'create' ? 'حداقل ۶ کاراکتر' : 'برای تغییر، رمز جدید را وارد کنید'}
            hint={mode === 'create'
              ? '⚠️ این رمز برای ورود خودکار ربات به سامانه مرکزی استفاده می‌شود'
              : 'خالی بگذارید تا رمز فعلی راننده حفظ شود'}
          />
        </div>
      </FormSection>

      <FormSection title="مشخصات راننده" icon={UserPlus} iconColor="text-cyan-600 dark:text-cyan-400">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <FormField formik={formik} name="driverFirstName" label="نام راننده" placeholder="حمیدرضا" />
          <FormField formik={formik} name="driverLastName" label="نام خانوادگی راننده" placeholder="حسینی" />
          <FormField formik={formik} name="driverMobile" label="شماره همراه راننده" format="digits" maxLength={11} placeholder="09123456789" />
          <FormField formik={formik} name="driverNationalCode" label="کد ملی راننده در بارنامه" format="digits" maxLength={10} placeholder="0012345678" />
        </div>
      </FormSection>

      <FormSection title="اطلاعات فرستنده" icon={Users} iconColor="text-emerald-600 dark:text-emerald-400">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <FormField formik={formik} name="senderFirstName" label="نام" placeholder="علی" />
          <FormField formik={formik} name="senderLastName" label="نام خانوادگی" placeholder="محمدی" />
          <FormField formik={formik} name="senderMobile" label="موبایل" format="digits" maxLength={11} placeholder="09120000000" />
          <FormField formik={formik} name="senderNationalCode" label="کد ملی" format="digits" maxLength={10} placeholder="0012345678" />
          <FormField formik={formik} name="senderTelNumber" label="تلفن ثابت" format="digits" maxLength={11} placeholder="02100000000" />
          <FormField formik={formik} name="senderPostalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" />
        </div>
      </FormSection>

      <FormSection title="اطلاعات گیرنده" icon={Users} iconColor="text-purple-600 dark:text-purple-400">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          <FormField formik={formik} name="receiverFirstName" label="نام" placeholder="رضا" />
          <FormField formik={formik} name="receiverLastName" label="نام خانوادگی" placeholder="احمدی" />
          <FormField formik={formik} name="receiverMobile" label="موبایل" format="digits" maxLength={11} placeholder="09120000000" />
          <FormField formik={formik} name="receiverNationalCode" label="کد ملی" format="digits" maxLength={10} placeholder="0012345678" />
          <FormField formik={formik} name="receiverTelNumber" label="تلفن ثابت" format="digits" maxLength={11} placeholder="02100000000" />
          <FormField formik={formik} name="receiverPostalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" />
        </div>
      </FormSection>

      <FormSection title="مبدأ بارگیری" icon={MapPin} iconColor="text-emerald-600 dark:text-emerald-400" badge={pointsBadge('source')}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FormField formik={formik} name="source.address" label="آدرس کامل" placeholder="تهران، ونک، خیابان..." className="md:col-span-2" />
            <FormField formik={formik} name="source.cityName" label="نام شهر" placeholder="تهران" />
            <FormField formik={formik} name="source.cityId" label="شناسه شهر (cityId)" format="digits" placeholder="1" />
            <FormField formik={formik} name="source.postalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" className="md:col-span-2" />
          </div>
          <LocationPicker
            label="انتخاب نقطه یا محدوده مبدأ روی نقشه"
            value={formik.values.source.coordinates}
            onChange={(coords) => {
              formik.setFieldValue('source.coordinates', coords);
              formik.setFieldTouched('source.coordinates', true, false);
            }}
            error={mapError('source')}
          />
        </div>
      </FormSection>

      <FormSection title="مقصد تخلیه" icon={MapPin} iconColor="text-rose-600 dark:text-rose-400" badge={pointsBadge('destination')}>
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <FormField formik={formik} name="destination.address" label="آدرس کامل" placeholder="تهران، سرسبز، ایستگاه مترو..." className="md:col-span-2" />
            <FormField formik={formik} name="destination.cityName" label="نام شهر" placeholder="تهران" />
            <FormField formik={formik} name="destination.cityId" label="شناسه شهر (cityId)" format="digits" placeholder="14" />
            <FormField formik={formik} name="destination.postalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" className="md:col-span-2" />
          </div>
          <LocationPicker
            label="انتخاب نقطه یا محدوده مقصد روی نقشه"
            value={formik.values.destination.coordinates}
            onChange={(coords) => {
              formik.setFieldValue('destination.coordinates', coords);
              formik.setFieldTouched('destination.coordinates', true, false);
            }}
            error={mapError('destination')}
          />
        </div>
      </FormSection>

      <FormSection title="اطلاعات پلاک خودرو" icon={Truck} iconColor="text-blue-600 dark:text-blue-400">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          <FormField formik={formik} name="t1" label="عدد ۱" format="digits" maxLength={2} placeholder="16" />
          <FormField formik={formik} name="t2" label="حرف / کد" dir="ltr" maxLength={3} placeholder="32" />
          <FormField formik={formik} name="t3" label="عدد ۲" format="digits" maxLength={3} placeholder="21" />
          <FormField formik={formik} name="t4" label="کد ایران" format="digits" maxLength={3} placeholder="297" />
          <FormField formik={formik} name="truckId" label="شناسه کامیون" format="digits" placeholder="16" />
        </div>
      </FormSection>

      <FormSection title="اطلاعات مالی" icon={Wallet} iconColor="text-emerald-600 dark:text-emerald-400">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
          <FormField formik={formik} name="rent" label="کرایه (ریال)" format="money" placeholder="5,000,000" />
          <FormField formik={formik} name="preRent" label="پیش‌کرایه" format="money" placeholder="0" />
          <FormField formik={formik} name="postRent" label="پس‌کرایه" format="money" placeholder="5,000,000" />
          <FormField formik={formik} name="value" label="ارزش بار" format="money" placeholder="100,000,000" />
        </div>
      </FormSection>

      <FormSection title="اطلاعات کالا" icon={Package} iconColor="text-purple-600 dark:text-purple-400" badge={formik.values.loadList.length}>
        <LoadListEditor formik={formik} />
      </FormSection>

      <div className="flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-3 dark:border-white/5">
        {mode === 'create' ? (
          <button type="button" onClick={() => { formik.resetForm(); toast.info('فرم پاک شد.'); }}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            <RotateCcw className="h-4 w-4" />
            پاک کردن فرم
          </button>
        ) : (
          <button type="button" onClick={onCancel}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            <X className="h-4 w-4" />
            انصراف
          </button>
        )}

        <button type="button" onClick={() => formik.submitForm()} disabled={formik.isSubmitting}
          className={`flex cursor-pointer items-center gap-2 rounded-lg border-t border-b-4 px-6 py-2.5 text-sm font-bold text-white transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60 ${
            mode === 'submit'
              ? 'border-cyan-300/60 border-b-cyan-800 bg-gradient-to-b from-cyan-500 to-teal-600 shadow-[0_10px_20px_-6px_rgba(6,182,212,0.6)] dark:border-b-cyan-950'
              : 'border-blue-300/60 border-b-blue-800 bg-gradient-to-b from-blue-500 to-blue-600 shadow-[0_10px_20px_-6px_rgba(37,99,235,0.65)] dark:border-b-blue-950'
          }`}>
          {formik.isSubmitting ? (
            <><Loader2 className="h-4 w-4 animate-spin" />در حال ثبت...</>
          ) : mode === 'submit' ? (
            <><Send className="h-4 w-4" />{submitLabel}</>
          ) : (
            <><CheckCircle2 className="h-4 w-4" />{submitLabel}</>
          )}
        </button>
      </div>
    </div>
  );
}