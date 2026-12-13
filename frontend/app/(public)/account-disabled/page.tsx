'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ShieldAlert, LogOut, Mail, Phone, Home } from 'lucide-react';

export default function AccountDisabledPage() {
  const router = useRouter();
  const [year, setYear] = useState<string>('');

  // جلوگیری از خطای prerender در Next.js 16
  useEffect(() => {
    setYear(new Date().getFullYear().toString());
  }, []);

  const handleLogout = () => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      window.dispatchEvent(new Event('auth-change'));
    }
    router.push('/login');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-red-50/30 to-slate-100 dark:from-[#04070f] dark:via-red-950/20 dark:to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* کارت اصلی */}
        <div className="bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl rounded-3xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
          {/* هدر با آیکون */}
          <div className="relative bg-gradient-to-br from-red-500 to-rose-600 p-8 text-white text-center">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(255,255,255,0.2),_transparent)]" />
            <div className="relative">
              <div className="inline-flex h-20 w-20 items-center justify-center rounded-2xl bg-white/20 backdrop-blur-sm mb-4 shadow-lg">
                <ShieldAlert className="h-10 w-10" />
              </div>
              <h1 className="text-2xl font-bold">حساب کاربری غیرفعال</h1>
              <p className="mt-2 text-sm text-red-100">
                دسترسی شما به سامانه مسدود شده است
              </p>
            </div>
          </div>

          {/* محتوا */}
          <div className="p-8 space-y-6">
            {/* پیام اصلی */}
            <div className="text-center space-y-3">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                حساب شما غیرفعال شده است
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                با عرض پوزش، حساب کاربری شما توسط مدیر سیستم غیرفعال شده است.
                برای فعال‌سازی مجدد لطفاً با پشتیبانی تماس بگیرید.
              </p>
            </div>

            {/* دلایل احتمالی */}
            <div className="bg-slate-50 dark:bg-slate-800/50 rounded-xl p-4 border border-slate-200 dark:border-white/10">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                دلایل احتمالی غیرفعال شدن:
              </h3>
              <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <li className="flex items-start gap-2">
                  <span className="text-red-500 mt-1">•</span>
                  <span>نقض قوانین استفاده از سامانه</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 mt-1">•</span>
                  <span>عدم پرداخت حق اشتراک</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 mt-1">•</span>
                  <span>فعالیت مشکوک در حساب کاربری</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-red-500 mt-1">•</span>
                  <span>درخواست کاربر برای تعلیق موقت</span>
                </li>
              </ul>
            </div>

            {/* اطلاعات تماس پشتیبانی */}
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white text-center">
                راه‌های ارتباط با پشتیبانی
              </h3>

              <a
                href="tel:02100000000"
                className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 hover:border-blue-400 dark:hover:border-blue-500 transition-colors group"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 group-hover:scale-110 transition-transform">
                  <Phone className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">تماس تلفنی</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white" dir="ltr">
                    021-00000000
                  </p>
                </div>
              </a>

              <a
                href="mailto:support@example.com"
                className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 hover:border-blue-400 dark:hover:border-blue-500 transition-colors group"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 group-hover:scale-110 transition-transform">
                  <Mail className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">ایمیل پشتیبانی</p>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    support@example.com
                  </p>
                </div>
              </a>
            </div>

            {/* دکمه‌های عملیات */}
            <div className="space-y-2 pt-2">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl
                           bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-600 hover:to-rose-700
                           text-white font-medium shadow-lg shadow-red-500/20
                           hover:shadow-xl hover:shadow-red-500/30
                           transition-all duration-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                خروج از حساب کاربری
              </button>

              <Link
                href="/"
                className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl
                           bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300
                           hover:bg-slate-200 dark:hover:bg-slate-700
                           font-medium transition-colors"
              >
                <Home className="h-4 w-4" />
                بازگشت به صفحه اصلی
              </Link>
            </div>
          </div>
        </div>

        {/* فوتر */}
        <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-6">
          © {year} سامانه بارنامه شهری - تمامی حقوق محفوظ است
        </p>
      </div>
    </div>
  );
}