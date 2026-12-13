'use client';

import Link from 'next/link';
import { Search, ArrowLeft, Home } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function NotFound() {
  const [year, setYear] = useState<string>('');

  useEffect(() => {
    setYear(new Date().getFullYear().toString());
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-slate-100 dark:from-[#04070f] dark:via-blue-950/20 dark:to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl text-center">
        {/* عدد 404 بزرگ */}
        <div className="relative mb-8">
          <div className="text-[8rem] sm:text-[12rem] font-black leading-none bg-gradient-to-br from-blue-500 via-cyan-500 to-indigo-600 bg-clip-text text-transparent opacity-20 select-none">
            404
          </div>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-24 w-24 sm:h-32 sm:w-32 items-center justify-center rounded-3xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-2xl shadow-blue-500/30">
              <Search className="h-12 w-12 sm:h-16 sm:w-16" />
            </div>
          </div>
        </div>

        {/* عنوان و توضیحات */}
        <div className="space-y-4 mb-8">
          <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 dark:text-white">
            صفحه مورد نظر یافت نشد
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed">
            متأسفانه صفحه‌ای که به دنبال آن هستید وجود ندارد یا به آدرس دیگری منتقل شده است.
          </p>
        </div>

        {/* کارت پیشنهادها */}
        <div className="bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl rounded-2xl shadow-xl border border-slate-200 dark:border-white/10 p-6 mb-8 max-w-md mx-auto text-right">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">
            پیشنهادهای ما:
          </h3>
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-400">
            <li className="flex items-center gap-2">
              <span className="text-blue-500">•</span>
              <span>آدرس وارد شده را بررسی کنید</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="text-blue-500">•</span>
              <span>از منوی اصلی به بخش مورد نظر بروید</span>
            </li>
            <li className="flex items-center gap-2">
              <span className="text-blue-500">•</span>
              <span>به صفحه اصلی بازگردید</span>
            </li>
          </ul>
        </div>

        {/* دکمه‌ها */}
        <div className="flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto">
          <Link
            href="/"
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl
                       bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600
                       text-white font-medium shadow-lg shadow-blue-500/20
                       hover:shadow-xl hover:shadow-blue-500/30
                       transition-all duration-200"
          >
            <Home className="h-4 w-4" />
            بازگشت به خانه
          </Link>

          <button
            type="button"
            onClick={() => window.history.back()}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-xl
                       bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300
                       border border-slate-200 dark:border-white/10
                       hover:bg-slate-50 dark:hover:bg-slate-700
                       font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            صفحه قبلی
          </button>
        </div>

        {/* فوتر */}
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-12">
          © {year} سامانه بارنامه شهری
        </p>
      </div>
    </div>
  );
}