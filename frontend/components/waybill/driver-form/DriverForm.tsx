'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useFormik } from 'formik';
import { toast } from 'sonner';

import {
  CheckCircle2, Download, Loader2, MapPin, Package, RotateCcw, Send,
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
import PlateInput from './PlateInput';
import CityAutocomplete from './CityAutocomplete';
import { findPackTypeIdByName } from './packTypeUtils';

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
  const [fetching, setFetching] = useState(false);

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
          await api.put(`/driver/${driverId}`, payload);
          const res = await api.post(`/waybill/submit/${driverId}`, { mode: 'manual' });
          toast.success(res.data?.message || 'در صف ارسال بارنامه قرار گرفت.');
        }

        onSuccess?.();
    } catch (error: any) {
      const errorMessage = error?.response?.data?.message || 'خطا در ثبت اطلاعات.';
      
      // پیام‌های خاص برای validation
      if (error?.response?.data?.errors) {
        const errors = error.response.data.errors;
        const cityErrors = errors.filter((e: any) => 
          e.path?.includes('cityId') || e.message?.includes('شناسه شهر')
        );
        
        if (cityErrors.length > 0) {
          toast.error('لطفاً شهر مبدأ و مقصد را دوباره انتخاب کنید تا شناسه شهر به‌درستی ثبت شود.', {
            duration: 5000,
          });
        } else {
          toast.error(errorMessage);
        }
      } else {
        toast.error(errorMessage);
      }
      
      if (error?.response?.status === 409 && mode !== 'submit') {
        setFieldError('nationalCode', 'این کد ملی قبلاً ثبت شده است');
      }
    }finally {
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

  // ─── Handler برای گرفتن اطلاعات از سامانه ───
  const handleFetchFromSamaneh = async () => {
    if (!formik.values.nationalCode || !formik.values.password) {
      toast.error('لطفاً کد ملی و رمز عبور سامانه را وارد کنید.');
      return;
    }

    setFetching(true);
    try {
      const res = await api.post(
        '/driver/fetch-from-samaneh',
        {
          nationalCode: formik.values.nationalCode,
          password: formik.values.password,
        },
        {
          timeout: 60000, // ← اضافه شد: 60 ثانیه timeout
        }
      );

      if (res.data?.success && res.data?.data) {
        const data = res.data.data;

        // ساخت مختصات از lat/lng دریافتی
        const sourceCoords = data.sourceLat && data.sourceLng
          ? [{ lat: Number(data.sourceLat), lng: Number(data.sourceLng) }]
          : formik.values.source.coordinates;

        const destCoords = data.destLat && data.destLng
          ? [{ lat: Number(data.destLat), lng: Number(data.destLng) }]
          : formik.values.destination.coordinates;

        formik.setValues({
          ...formik.values,
          senderFirstName: data.senderFirstName || formik.values.senderFirstName,
          senderLastName: data.senderLastName || formik.values.senderLastName,
          receiverFirstName: data.receiverFirstName || formik.values.receiverFirstName,
          receiverLastName: data.receiverLastName || formik.values.receiverLastName,
          driverFirstName: data.driverFirstName || formik.values.driverFirstName,
          driverLastName: data.driverLastName || formik.values.driverLastName,
          driverNationalCode: data.driverNationalCode || formik.values.driverNationalCode,
          t1: data.t1,
          t2: data.t2,
          t3: data.t3,
          t4: data.t4,
          value: String(data.value) || formik.values.value,
          source: {
            ...formik.values.source,
            cityName: data.sourceCityName || formik.values.source.cityName,
            address: data.sourceAddress || formik.values.source.address,
            cityId: 0,
            coordinates: sourceCoords,
          },
          destination: {
            ...formik.values.destination,
            cityName: data.destCityName || formik.values.destination.cityName,
            address: data.destAddress || formik.values.destination.address,
            cityId: 0,
            coordinates: destCoords,
          },
        });


     // پر کردن لیست کالاها
      if (data.loadList && Array.isArray(data.loadList) && data.loadList.length > 0) {

        const formattedLoadList = data.loadList.map((item: Record<string, unknown>, index: number) => {
          const packTypeName = String(item.PackTypeName || '');
          let packTypeId = String(item.PackTypeId || '');

          // ✅ اگر بک‌اند PackTypeId را خالی فرستاده، در فرانت تبدیل کن
          if (!packTypeId && packTypeName) {
            packTypeId = findPackTypeIdByName(packTypeName);
          }

          return {
            ID: String(index + 1),
            ProductId: String(item.ProductId || ''),
            Name: String(item.Name || ''),
            Wheight: String(item.Wheight || '0'),
            PackTypeId: packTypeId,
            PackTypeName: packTypeName,
            BoxNum: String(item.BoxNum || '1'),
            Description: String(item.Description || ''),
          };
        });
        formik.setFieldValue('loadList', formattedLoadList);
        toast.success(`${formattedLoadList.length} کالا به‌صورت خودکار اضافه شد.`);
      }

        toast.success('اطلاعات با موفقیت از سامانه دریافت شد.');
      }
      else {
        toast.error(res.data?.message || 'خطا در دریافت اطلاعات.');
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'خطا در دریافت اطلاعات از سامانه.');
    } finally {
      setFetching(false);
    }
  };

    const mapError = (key: 'source' | 'destination') => {
      // فعلاً خطای coordinates را نمایش نده (چون اختیاری است)
      return undefined;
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

        {/* دکمه گرفتن اطلاعات از سامانه */}
        {mode === 'create' && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={handleFetchFromSamaneh}
              disabled={fetching || !formik.values.nationalCode || !formik.values.password}
              className="flex cursor-pointer items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300"
            >
              {fetching ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  در حال دریافت...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  گرفتن اطلاعات از سامانه
                </>
              )}
            </button>
          </div>
        )}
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
            <CityAutocomplete
              label="جستجوی شهر مبدأ"
              value={formik.values.source.cityName}
              onChange={(data) => {

                formik.setFieldValue('source.cityName', data.cityName);
                formik.setFieldValue('source.address', data.address);
                formik.setFieldValue('source.cityId', data.cityId);
                formik.setFieldValue('source.coordinates', data.coordinates);
                formik.setFieldTouched('source.cityName', true, false);
                formik.setFieldTouched('source.address', true, false);
                formik.setFieldTouched('source.coordinates', true, false);
              }}
              placeholder="مثلاً: تهران ونک"
            />
            <FormField formik={formik} name="source.postalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" />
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
            <CityAutocomplete
              label="جستجوی شهر مقصد"
              value={formik.values.destination.cityName}
              onChange={(data) => {
                formik.setFieldValue('destination.cityName', data.cityName);
                formik.setFieldValue('destination.address', data.address);
                formik.setFieldValue('destination.cityId', data.cityId);
                formik.setFieldValue('destination.coordinates', data.coordinates);
                formik.setFieldTouched('destination.cityName', true, false);
                formik.setFieldTouched('destination.address', true, false);
                formik.setFieldTouched('destination.coordinates', true, false);
              }}
              placeholder="مثلاً: اصفهان"
            />
            <FormField formik={formik} name="destination.postalCode" label="کد پستی" format="digits" maxLength={10} placeholder="1234567890" />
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
        <PlateInput formik={formik} />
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