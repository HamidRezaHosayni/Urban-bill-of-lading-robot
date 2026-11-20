'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ShieldCheck,
  Phone,
  MessageCircle,
  Truck,
  ExternalLink,
  ChevronLeft,
  ArrowUp,
  FileCheck2,
} from 'lucide-react';

export default function Footer() {
  const [year, setYear] = useState<number>(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative mt-24 overflow-hidden bg-[#060a14] text-slate-300 pt-20 pb-8 border-t border-blue-500/20">
      {/* لایه ۱: شبکه سه‌بعدی پرسپکتیو در پس‌زمینه */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        {/* نورهای محیطی */}
        <div className="absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-blue-600/20 blur-[110px]" />
        <div className="absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-cyan-500/15 blur-[120px]" />

        {/* کف شطرنجی با زاویه پرسپکتیو ۳ بعدی */}
        <div
          className="absolute inset-x-0 bottom-0 h-64 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(59,130,246,0.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(59,130,246,0.35) 1px, transparent 1px)',
            backgroundSize: '44px 44px',
            transform: 'perspective(500px) rotateX(62deg) scale(1.4)',
            transformOrigin: 'bottom center',
            maskImage: 'linear-gradient(to top, black 20%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to top, black 20%, transparent 100%)',
          }}
        />
      </div>

      {/* خط نوری درخشان بالای فوتر */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-blue-400/70 to-transparent" />

      <div className="container relative z-10 mx-auto px-4">
        {/* لایه ۲: نوار شناور سه‌بعدی بالایی (دعوت به اقدام سریع) */}
        <div className="mb-14 rounded-2xl bg-gradient-to-l from-blue-950/90 via-slate-900/95 to-slate-900/95 p-6 md:p-8 border border-white/10 border-b-4 border-b-blue-950 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.15)] backdrop-blur-xl">
          <div className="flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              {/* آیکون مکعبی سه‌بعدی */}
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white border-t border-white/40 border-b-4 border-b-indigo-950 shadow-[0_12px_25px_-5px_rgba(59,130,246,0.65)]">
                <Truck className="h-7 w-7" />
              </div>
              <div>
                <h2 className="text-lg md:text-xl font-bold text-white">
                  دستیار هوشمند صدور بارنامه شهری
                </h2>
                <p className="text-xs md:text-sm text-slate-400 mt-1">
                  ثبت سریع، بدون خطا و متصل به زیرساخت رسمی سامانه مرکزی بارنامه شهری
                </p>
              </div>
            </div>

            {/* دکمه فشاری ۳ بعدی */}
            <Link
              href="/waybill/new"
              className="group relative inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-6 py-3.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-900 shadow-[0_14px_28px_-8px_rgba(37,99,235,0.75)] transition-all duration-200 hover:-translate-y-1 hover:brightness-110 active:translate-y-0.5 active:border-b-2"
            >
              <FileCheck2 className="h-4 w-4" />
              <span>ثبت بارنامه جدید</span>
            </Link>
          </div>
        </div>

        {/* لایه ۳: چهار کارت برجسته سه‌بعدی */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          {/* کارت ۱: درباره سامانه */}
          <div className="group rounded-2xl bg-gradient-to-b from-slate-800/70 to-slate-900/90 p-6 border border-white/10 border-b-4 border-b-slate-950 shadow-[0_20px_35px_-15px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-500/30">
            <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shadow-[0_0_10px_#3b82f6]" />
              درباره سامانه
            </h3>
            <p className="text-sm leading-7 text-slate-400 mb-5">
              پلتفرم هوشمند صدور بارنامه شهری، ابزاری واسط برای تسهیل فرآیند ثبت بارنامه جهت حفظ سهمیه سوخت و جلوگیری از جریمه‌های ترافیکی است.
            </p>
            {/* باکس فرورفته (Inset 3D) برای شفافیت قانونی */}
            <div className="rounded-xl bg-slate-950/80 p-3.5 border border-slate-800/90 shadow-[inset_0_3px_8px_rgba(0,0,0,0.7)] text-xs leading-6 text-slate-400">
              <strong className="text-amber-400">توجه:</strong> تمامی بارنامه‌ها پس از پردازش، به صورت رسمی در سامانه مرکزی{' '}
              <span className="text-blue-400 font-mono" dir="ltr">
                barname.utcms.ir
              </span>{' '}
              ثبت نهایی می‌شوند.
            </div>
          </div>

          {/* کارت ۲: دسترسی سریع */}
          <div className="rounded-2xl bg-gradient-to-b from-slate-800/70 to-slate-900/90 p-6 border border-white/10 border-b-4 border-b-slate-950 shadow-[0_20px_35px_-15px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-500/30">
            <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-cyan-400 shadow-[0_0_10px_#22d3ee]" />
              دسترسی سریع
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { href: '/waybill/new', label: 'ثبت بارنامه جدید' },
                { href: '/tracking', label: 'پیگیری وضعیت بارنامه' },
                { href: '/download-app', label: 'دانلود اپ اندروید OTP' },
                { href: '/terms', label: 'قوانین و مقررات' },
              ].map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="group flex items-center justify-between rounded-xl bg-slate-900/60 px-3.5 py-2.5 border border-white/5 border-b-2 border-b-slate-950 transition-all duration-200 hover:-translate-x-1 hover:bg-blue-600/15 hover:border-blue-400/30 hover:text-white"
                  >
                    <span>{item.label}</span>
                    <ChevronLeft className="h-4 w-4 text-slate-500 transition-transform duration-200 group-hover:-translate-x-1 group-hover:text-blue-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* کارت ۳: سامانه‌های مرجع */}
          <div className="rounded-2xl bg-gradient-to-b from-slate-800/70 to-slate-900/90 p-6 border border-white/10 border-b-4 border-b-slate-950 shadow-[0_20px_35px_-15px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-500/30">
            <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_10px_#34d399]" />
              سامانه‌های مرجع
            </h3>
            <div className="space-y-3 text-sm">
              <a
                href="https://barname.utcms.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 p-3.5 border border-white/10 border-b-4 border-b-slate-950 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-emerald-400/40"
              >
                <div>
                  <div className="font-semibold text-white group-hover:text-emerald-300 transition-colors">
                    سامانه بارنامه شهری
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5" dir="ltr">
                    barname.utcms.ir
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-emerald-400" />
              </a>

              <a
                href="https://utcms.ir"
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-center justify-between rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 p-3.5 border border-white/10 border-b-4 border-b-slate-950 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-blue-400/40"
              >
                <div>
                  <div className="font-semibold text-white group-hover:text-blue-300 transition-colors">
                    مدیریت حمل‌ونقل درون‌شهری
                  </div>
                  <div className="text-xs text-slate-400 font-mono mt-0.5" dir="ltr">
                    utcms.ir
                  </div>
                </div>
                <ExternalLink className="h-4 w-4 text-slate-400 group-hover:text-blue-400" />
              </a>
            </div>
          </div>

          {/* کارت ۴: پشتیبانی و نماد سه‌بعدی معلق */}
          <div className="rounded-2xl bg-gradient-to-b from-slate-800/70 to-slate-900/90 p-6 border border-white/10 border-b-4 border-b-slate-950 shadow-[0_20px_35px_-15px_rgba(0,0,0,0.9),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:border-blue-500/30 flex flex-col justify-between">
            <div>
              <h3 className="text-white font-bold text-base mb-4 flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-400 shadow-[0_0_10px_#818cf8]" />
                پشتیبانی و مجوزها
              </h3>

              <div className="space-y-2.5 mb-6">
                <a
                  href="tel:02112345678"
                  className="flex items-center gap-3 rounded-xl bg-slate-950/70 px-3.5 py-2.5 border border-white/5 shadow-inner hover:border-blue-500/40 transition-colors text-sm"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/15 text-blue-400">
                    <Phone className="h-4 w-4" />
                  </span>
                  <span className="font-mono text-slate-200" dir="ltr">
                    ۰۲۱-۱۲۳۴۵۶۷۸
                  </span>
                </a>

                <div className="flex items-center gap-3 rounded-xl bg-slate-950/70 px-3.5 py-2.5 border border-white/5 shadow-inner text-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <span className="text-slate-300">پشتیبانی در بله و ایتا</span>
                </div>
              </div>
            </div>

            {/* باکس سه‌بعدی اینماد با افکت چرخش هنگام هاور */}
            <div className="flex flex-col items-center" style={{ perspective: '800px' }}>
              <div
                className="group/badge relative flex h-24 w-24 cursor-pointer items-center justify-center rounded-2xl bg-gradient-to-br from-white via-slate-100 to-slate-300 border-t-2 border-white border-b-4 border-b-slate-400 shadow-[0_18px_30px_-8px_rgba(0,0,0,0.85)] transition-all duration-300 hover:[transform:rotateY(-15deg)_rotateX(12deg)_translateY(-6px)]"
              >
                <ShieldCheck className="h-11 w-11 text-blue-700 drop-shadow-[0_4px_6px_rgba(29,78,216,0.35)] transition-transform duration-300 group-hover/badge:scale-110" />
              </div>
              <p className="text-xs mt-2.5 text-slate-400 font-medium">
                نماد اعتماد الکترونیکی
              </p>
            </div>
          </div>
        </div>

        {/* لایه ۴: نوار کپی‌رایت فرورفته و دکمه بازگشت به بالا */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 rounded-2xl bg-slate-950/80 px-6 py-4 border border-white/5 shadow-[inset_0_2px_10px_rgba(0,0,0,0.75)]">
          <p className="text-xs text-slate-400">
            تمامی حقوق این سامانه محفوظ است © {year}
          </p>

          <button
            type="button"
            onClick={scrollToTop}
            aria-label="بازگشت به بالا"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 px-4 py-2 text-xs font-medium text-slate-200 border-t border-white/15 border-b-4 border-b-black shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:text-white active:translate-y-0.5 active:border-b-2 cursor-pointer"
          >
            <span>بازگشت به بالا</span>
            <ArrowUp className="h-3.5 w-3.5 text-blue-400" />
          </button>
        </div>
      </div>
    </footer>
  );
}