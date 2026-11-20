'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import {
  UserPlus,
  User,
  CreditCard,
  Phone,
  Mail,
  AtSign,
  Lock,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ArrowLeft,
} from 'lucide-react';
import { api } from '@/services/api';

const registerValidationSchema = Yup.object({
  firstName: Yup.string()
    .trim()
    .min(2, 'نام باید حداقل ۲ کاراکتر باشد')
    .required('وارد کردن نام الزامی است'),
  lastName: Yup.string()
    .trim()
    .min(2, 'نام خانوادگی باید حداقل ۲ کاراکتر باشد')
    .required('وارد کردن نام خانوادگی الزامی است'),
  nationalCode: Yup.string()
    .matches(/^\d{10}$/, 'کد ملی باید دقیقاً ۱۰ رقم و با اعداد انگلیسی باشد')
    .required('وارد کردن کد ملی الزامی است'),
  mobile: Yup.string()
    .matches(/^09\d{9}$/, 'شماره همراه باید با 09 شروع شده و ۱۱ رقم باشد')
    .required('وارد کردن شماره همراه الزامی است'),
  email: Yup.string()
    .trim()
    .email('فرمت ایمیل واردشده معتبر نیست')
    .required('وارد کردن ایمیل الزامی است'),
  username: Yup.string()
    .trim()
    .min(3, 'نام کاربری باید حداقل ۳ کاراکتر باشد')
    .matches(
      /^[a-zA-Z0-9_.-]+$/,
      'نام کاربری فقط می‌تواند شامل حروف انگلیسی، عدد و _ باشد'
    )
    .required('وارد کردن نام کاربری الزامی است'),
  password: Yup.string()
    .min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد')
    .required('وارد کردن رمز عبور الزامی است'),
  confirmPassword: Yup.string()
    .oneOf([Yup.ref('password')], 'تکرار رمز عبور با رمز عبور مطابقت ندارد')
    .required('تکرار رمز عبور الزامی است'),
});

export default function RegisterPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      firstName: '',
      lastName: '',
      nationalCode: '',
      mobile: '',
      email: '',
      username: '',
      password: '',
      confirmPassword: '',
    },
    validationSchema: registerValidationSchema,
    onSubmit: async (values, { setSubmitting }) => {
      setServerError(null);
      setSuccessMessage(null);

      try {
        const response = await api.post('/register', {
          firstName: values.firstName.trim(),
          lastName: values.lastName.trim(),
          nationalCode: values.nationalCode.trim(),
          mobile: values.mobile.trim(),
          email: values.email.trim().toLowerCase(),
          username: values.username.trim(),
          password: values.password,
          confirmPassword: values.confirmPassword,
        });

        setSuccessMessage(
          response.data?.message ||
            'ثبت‌نام با موفقیت انجام شد. در حال انتقال به صفحه ورود...'
        );

        setTimeout(() => {
          router.push('/login');
        }, 1200);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          setServerError(
            error.response?.data?.message ||
              'خطا در ثبت اطلاعات. لطفاً مقادیر واردشده را بررسی کنید.'
          );
        } else {
          setServerError('خطای غیرمنتظره‌ای در ارتباط با سرور رخ داد.');
        }
      } finally {
        setSubmitting(false);
      }
    },
  });

  const inputBaseClass = (fieldName: keyof typeof formik.values) =>
    `w-full rounded-xl bg-slate-100/80 dark:bg-slate-950/80 py-3 pr-10 pl-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border shadow-inner outline-none transition-all ${
      formik.touched[fieldName] && formik.errors[fieldName]
        ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20'
        : 'border-slate-200 dark:border-white/10 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
    }`;

  return (
    <div className="relative flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
      {/* نورهای پس‌زمینه */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute top-10 right-1/4 h-80 w-80 rounded-full bg-blue-500/15 dark:bg-blue-600/20 blur-[120px]" />
        <div className="absolute bottom-10 left-1/4 h-80 w-80 rounded-full bg-cyan-400/15 dark:bg-cyan-500/15 blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-2xl">
        {/* کارت سه‌بعدی فرم ثبت‌نام */}
        <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-900/95 dark:to-[#070d1d] p-7 sm:p-10 border border-slate-200 dark:border-white/15 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_25px_55px_-15px_rgba(15,23,42,0.18)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          {/* هدر کارت */}
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white border-t border-white/40 border-b-4 border-b-indigo-900 shadow-[0_12px_24px_-6px_rgba(59,130,246,0.6)]">
              <UserPlus className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              ایجاد حساب کاربری جدید
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              اطلاعات هویتی خود را جهت ثبت‌نام در سامانه هوشمند بارنامه شهری تکمیل کنید
            </p>
          </div>

          {/* پیام‌های خطا و موفقیت */}
          {serverError && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3.5 text-xs sm:text-sm text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage && (
            <div className="mb-6 flex items-start gap-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-3.5 text-xs sm:text-sm text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
              <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {/* فرم ثبت‌نام دو ستونه با Formik */}
          <form onSubmit={formik.handleSubmit} className="space-y-5" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* ۱. نام */}
              <div>
                <label
                  htmlFor="firstName"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  نام
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="firstName"
                    name="firstName"
                    type="text"
                    placeholder="مثال: حمیدرضا"
                    value={formik.values.firstName}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={inputBaseClass('firstName')}
                  />
                </div>
                {formik.touched.firstName && formik.errors.firstName && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.firstName}
                  </p>
                )}
              </div>

              {/* ۲. نام خانوادگی */}
              <div>
                <label
                  htmlFor="lastName"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  نام خانوادگی
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="lastName"
                    name="lastName"
                    type="text"
                    placeholder="مثال: حسینی"
                    value={formik.values.lastName}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={inputBaseClass('lastName')}
                  />
                </div>
                {formik.touched.lastName && formik.errors.lastName && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.lastName}
                  </p>
                )}
              </div>

              {/* ۳. کد ملی */}
              <div>
                <label
                  htmlFor="nationalCode"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  کد ملی
                </label>
                <div className="relative">
                  <CreditCard className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="nationalCode"
                    name="nationalCode"
                    type="text"
                    inputMode="numeric"
                    maxLength={10}
                    dir="ltr"
                    placeholder="0012345678"
                    value={formik.values.nationalCode}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('nationalCode')} text-right font-mono`}
                  />
                </div>
                {formik.touched.nationalCode && formik.errors.nationalCode && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.nationalCode}
                  </p>
                )}
              </div>

              {/* ۴. شماره همراه */}
              <div>
                <label
                  htmlFor="mobile"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  شماره همراه
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="mobile"
                    name="mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    dir="ltr"
                    placeholder="09123456789"
                    value={formik.values.mobile}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('mobile')} text-right font-mono`}
                  />
                </div>
                {formik.touched.mobile && formik.errors.mobile && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.mobile}
                  </p>
                )}
              </div>

              {/* ۵. ایمیل */}
              <div>
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  ایمیل
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    dir="ltr"
                    placeholder="example@gmail.com"
                    value={formik.values.email}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('email')} text-right`}
                  />
                </div>
                {formik.touched.email && formik.errors.email && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.email}
                  </p>
                )}
              </div>

              {/* ۶. یوزرنیم */}
              <div>
                <label
                  htmlFor="username"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  نام کاربری (Username)
                </label>
                <div className="relative">
                  <AtSign className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="username"
                    name="username"
                    type="text"
                    dir="ltr"
                    placeholder="hamid_driver"
                    value={formik.values.username}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('username')} text-right`}
                  />
                </div>
                {formik.touched.username && formik.errors.username && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.username}
                  </p>
                )}
              </div>

              {/* ۷. پسورد */}
              <div>
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  رمز عبور
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    placeholder="حداقل ۶ کاراکتر"
                    value={formik.values.password}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('password')} pl-11 text-right`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label="نمایش رمز عبور"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {formik.touched.password && formik.errors.password && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {formik.errors.password}
                  </p>
                )}
              </div>

              {/* ۸. تکرار پسورد */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2"
                >
                  تکرار رمز عبور
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    id="confirmPassword"
                    name="confirmPassword"
                    type={showConfirmPassword ? 'text' : 'password'}
                    dir="ltr"
                    placeholder="رمز عبور را مجدداً وارد کنید"
                    value={formik.values.confirmPassword}
                    onChange={formik.handleChange}
                    onBlur={formik.handleBlur}
                    className={`${inputBaseClass('confirmPassword')} pl-11 text-right`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label="نمایش تکرار رمز عبور"
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
                {formik.touched.confirmPassword &&
                  formik.errors.confirmPassword && (
                    <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                      {formik.errors.confirmPassword}
                    </p>
                  )}
              </div>
            </div>

            {/* دکمه ثبت‌نام سه‌بعدی */}
            <button
              type="submit"
              disabled={formik.isSubmitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 py-3.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-800 dark:border-b-blue-950 shadow-[0_14px_26px_-8px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {formik.isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>در حال ثبت اطلاعات...</span>
                </>
              ) : (
                <>
                  <span>تکمیل ثبت‌نام</span>
                  <ArrowLeft className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* لینک بازگشت به ورود */}
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10 text-center text-sm text-slate-600 dark:text-slate-400">
            قبلاً ثبت‌نام کرده‌اید؟{' '}
            <Link
              href="/login"
              className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
            >
              وارد حساب کاربری شوید
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}