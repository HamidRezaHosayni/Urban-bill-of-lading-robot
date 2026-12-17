'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import axios from 'axios';
import { LogIn, User, Lock, Eye, EyeOff, Loader2, ArrowLeft, Crown } from 'lucide-react';
import { api } from '@/services/api';
import { toast } from 'sonner';
import '../subscription.css';

const loginValidationSchema = Yup.object({
  identifier: Yup.string()
    .trim()
    .min(3, 'حداقل ۳ کاراکتر وارد کنید')
    .required('وارد کردن شماره همراه، ایمیل یا نام کاربری الزامی است'),
  password: Yup.string()
    .min(6, 'رمز عبور باید حداقل ۶ کاراکتر باشد')
    .required('وارد کردن رمز عبور الزامی است'),
});

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);

  const formik = useFormik({
    initialValues: { identifier: '', password: '' },
    validationSchema: loginValidationSchema,
    onSubmit: async (values, { setSubmitting }) => {
      try {
        const response = await api.post('/login', {
          identifier: values.identifier.trim(),
          password: values.password,
        });
        const { user, message } = response.data;

        // ✅ فقط کاربر دارای اشتراک به اینجا می‌رسد (بک‌اند تضمین کرده)
        localStorage.setItem('user', JSON.stringify(user));
        window.dispatchEvent(new Event('auth-change'));
        toast.success(message || 'ورود با موفقیت انجام شد.');
        setTimeout(() => router.replace('/dashboard'), 700);
      } catch (error) {
        if (axios.isAxiosError(error)) {
          const data = error.response?.data;
          const status = error.response?.status;

          // ✅ بدون اشتراک / غیرفعال → پاک کردن نشست و هدایت به خرید
          if (status === 403 && (data?.code === 'NO_SUBSCRIPTION' || data?.code === 'ACCOUNT_DISABLED')) {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            window.dispatchEvent(new Event('auth-change'));
            toast.error(data?.message || 'اشتراک فعال ندارید.');
            setTimeout(() => router.replace('/subscribe'), 600);
            return;
          }

          toast.error(data?.message || 'خطا در ارتباط با سرور.');
        } else {
          toast.error('خطای غیرمنتظره‌ای رخ داد.');
        }
      } finally {
        setSubmitting(false);
      }
    },
  });

  const inputCls = (err?: boolean) =>
    `w-full rounded-xl bg-slate-100/80 dark:bg-slate-950/80 py-3 pr-10 pl-4 text-sm text-right text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 border shadow-inner outline-none transition-all ${
      err
        ? 'border-rose-500 focus:ring-2 focus:ring-rose-500/20'
        : 'border-slate-200 dark:border-white/10 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
    }`;

  return (
    <div className="relative flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="sub-drift absolute top-12 right-1/3 h-72 w-72 rounded-full bg-blue-500/15 dark:bg-blue-600/20 blur-[110px]" />
        <div className="sub-drift absolute bottom-12 left-1/3 h-72 w-72 rounded-full bg-cyan-400/15 dark:bg-cyan-500/15 blur-[110px]" style={{ animationDelay: '-7s' }} />
        <div className="sub-grain absolute inset-0 opacity-[0.04]" />
      </div>

      <div className="sub-rise relative z-10 w-full max-w-md">
        <div className="rounded-3xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-900/95 dark:to-[#070d1d] p-7 sm:p-9 border border-slate-200 dark:border-white/15 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_25px_55px_-15px_rgba(15,23,42,0.18)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)] backdrop-blur-xl">
          <div className="text-center mb-8">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white border-t border-white/40 border-b-4 border-b-indigo-900 shadow-[0_12px_24px_-6px_rgba(59,130,246,0.6)]">
              <LogIn className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">ورود به حساب کاربری</h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5">با شماره همراه، ایمیل یا نام کاربری خود وارد شوید</p>
          </div>

          <form onSubmit={formik.handleSubmit} className="space-y-5" noValidate>
            <div>
              <label htmlFor="identifier" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">شماره همراه، ایمیل یا نام کاربری</label>
              <div className="relative">
                <User className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input id="identifier" name="identifier" type="text" dir="ltr" placeholder="09123456789 / user@mail.com / username"
                  value={formik.values.identifier} onChange={formik.handleChange} onBlur={formik.handleBlur}
                  className={inputCls(!!(formik.touched.identifier && formik.errors.identifier))} />
              </div>
              {formik.touched.identifier && formik.errors.identifier && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{formik.errors.identifier}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">رمز عبور</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input id="password" name="password" type={showPassword ? 'text' : 'password'} dir="ltr" placeholder="••••••••"
                  value={formik.values.password} onChange={formik.handleChange} onBlur={formik.handleBlur}
                  className={`${inputCls(!!(formik.touched.password && formik.errors.password))} pl-11`} />
                <button type="button" onClick={() => setShowPassword((p) => !p)} aria-label="نمایش یا مخفی کردن رمز عبور"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {formik.touched.password && formik.errors.password && (
                <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">{formik.errors.password}</p>
              )}
            </div>

            <button type="submit" disabled={formik.isSubmitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 py-3.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-800 dark:border-b-blue-950 shadow-[0_14px_26px_-8px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer">
              {formik.isSubmitting ? (<><Loader2 className="h-4 w-4 animate-spin" /><span>در حال ورود...</span></>) : (<><span>ورود به پنل</span><ArrowLeft className="h-4 w-4" /></>)}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-white/10 space-y-3 text-center text-sm text-slate-600 dark:text-slate-400">
            <Link href="/subscribe" className="flex items-center justify-center gap-2 font-bold text-amber-600 dark:text-amber-400 hover:underline">
              <Crown className="h-4 w-4" />اشتراک ندارید؟ تهیه اشتراک
            </Link>
            <p>حساب کاربری ندارید؟ <Link href="/register" className="font-bold text-blue-600 dark:text-blue-400 hover:underline">ثبت‌نام کنید</Link></p>
          </div>
        </div>
      </div>
    </div>
  );
}