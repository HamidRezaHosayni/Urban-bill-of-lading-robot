'use client';

import { useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  FileCheck2,
  Fuel,
  ShieldCheck,
  Smartphone,
  Zap,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ArrowLeft,
  MapPin,
  Cpu,
  Radio,
} from 'lucide-react';

// بارگذاری کلاینت‌ساید صحنه Three.js برای جلوگیری از خطای SSR
const LogisticsScene3D = dynamic(
  () => import('@/components/home/LogisticsScene3D'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[340px] sm:h-[420px] lg:h-[480px] w-full items-center justify-center rounded-3xl bg-slate-200/50 dark:bg-slate-900/50 border border-slate-300/60 dark:border-white/10">
        <div className="flex flex-col items-center gap-3 text-slate-500 dark:text-slate-400">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <span className="text-xs font-medium">در حال بارگذاری صحنه سه‌بعدی...</span>
        </div>
      </div>
    ),
  }
);

const features = [
  {
    icon: Fuel,
    title: 'حفظ و دریافت سهمیه سوخت گازوئیل',
    description:
      'ثبت منظم و دقیق بارنامه شهری حقیقی منطبق با پیمایش دستگاه سیپاد برای واریز کامل سهمیه سوخت عملکردی ناوگان.',
    color: 'from-amber-500 to-orange-600',
    shadow: 'shadow-amber-500/30',
  },
  {
    icon: ShieldCheck,
    title: 'پیشگیری از جریمه و توقیف خودرو',
    description:
      'دریافت کد رهگیری یکتای رسمی قابل استعلام آنلاین توسط پلیس راهور و بازرسان سازمان مدیریت بار شهرداری.',
    color: 'from-emerald-500 to-teal-600',
    shadow: 'shadow-emerald-500/30',
  },
  {
    icon: Zap,
    title: 'فرم سریع بدون درگیری با خطاها',
    description:
      'ثبت اطلاعات چهاربخشی بار (فرستنده، گیرنده، کالا و مبدأ/مقصد) در محیطی روان با ذخیره اطلاعات پرتکرار ناوگان.',
    color: 'from-blue-500 to-indigo-600',
    shadow: 'shadow-blue-500/30',
  },
  {
    icon: Smartphone,
    title: 'دریافت خودکار کد تایید پیامکی (OTP)',
    description:
      'هماهنگی کامل با اپلیکیشن اندرویدی پیامک‌خوان جهت ارسال خودکار کدهای دو مرحله‌ای به دستیار پردازش بارنامه.',
    color: 'from-cyan-500 to-sky-600',
    shadow: 'shadow-cyan-500/30',
  },
];

const steps = [
  {
    step: '۰۱',
    icon: Radio,
    title: 'ورود و اتصال ناوگان',
    description:
      'با کد ملی و شماره موبایل احراز هویت شده در utcms.ir وارد شوید و پلاک تأییدشده خود را انتخاب کنید.',
  },
  {
    step: '۰۲',
    icon: MapPin,
    title: 'ثبت مشخصات بار و مسیر',
    description:
      'مشخصات فرستنده، گیرنده، کالا، کرایه و موقعیت مبدأ و مقصد را در فرم ساده ما ثبت کنید.',
  },
  {
    step: '۰۳',
    icon: Cpu,
    title: 'پردازش هوشمند و دریافت کد رهگیری',
    description:
      'سیستم به‌صورت زنده وضعیت ثبت را از طریق ارتباط لحظه‌ای نمایش داده و کد رهگیری یکتا را تحویل می‌دهد.',
  },
];

const prerequisites = [
  'ثبت‌نام قبلی و تکمیل پرونده ناوگان در سامانه مرکزی utcms.ir',
  'ثبت و تأیید نهایی «ارتباط راننده و خودرو» بین مالک و راننده در پنل utcms.ir',
  'کارت ملی راننده و مالک همراه با شماره موبایل فعال به نام خود فرد',
  'کارت هوشمند رانندگی و کارت هوشمند خودرو (معتبر و غیرمنقضی)',
  'برگ سبز، کارت خودرو، بیمه‌نامه شخص ثالث معتبر و معاینه فنی فعال',
  'پروانه فعالیت خودرو و پروانه اشتغال راننده تأییدشده توسط شهرداری',
];

const faqs = [
  {
    q: 'آیا بارنامه‌ای که از این طریق ثبت می‌شود قانونی است و در سهمیه سوخت لحاظ می‌شود؟',
    a: 'بله؛ ثبت نهایی اطلاعات و صدور شماره رهگیری یکتا مستقیماً در درگاه رسمی سامانه مرکزی صدور بارنامه شهری (barname.utcms.ir) انجام می‌شود و مبنای استعلام پلیس، شهرداری و محاسبه سهمیه سوخت عملکردی است.',
  },
  {
    q: 'آیا قبل از استفاده از این وب‌سایت باید در سامانه utcms.ir ثبت‌نام کرده باشم؟',
    a: 'بله؛ پیش‌نیاز صدور هرگونه بارنامه شهری قانونی، احراز مدارک و تأیید «ارتباط راننده و خودرو» در سامانه utcms.ir است. تا زمانی که این ارتباط تأیید نشود، پلاک در سامانه نمایش داده نمی‌شود.',
  },
  {
    q: 'کد تایید پیامکی (OTP) هنگام صدور بارنامه چگونه وارد می‌شود؟',
    a: 'کاربران اندروید می‌توانند اپلیکیشن سبک پیامک‌خوان ما را نصب کنند تا کدهای دریافتی از سرشماره سامانه به‌صورت خودکار و امن به دستیار ثبت ارسال شود؛ همچنین امکان وارد کردن دستی کد به‌صورت زنده در صفحه وجود دارد.',
  },
  {
    q: 'آیا سامانه قدیمی barbareg (baarbarg.ir) همچنان معتبر است؟',
    a: 'خیر؛ طبق ابلاغیه‌های سازمان شهرداری‌ها و دهیاری‌های کشور، تمامی فرآیندهای ثبت و پیگیری به سامانه مرکزی جدید barname.utcms.ir منتقل شده و سامانه قدیمی متوقف می‌گردد.',
  },
];

export default function HomePage() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="relative overflow-hidden">
      {/* بخش ۱: Hero Section همراه با صحنه سه‌بعدی Three.js */}
      <section className="relative pt-10 pb-16 lg:pt-16 lg:pb-24">
        {/* نورهای محیطی پس‌زمینه */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="absolute -top-24 right-1/4 h-96 w-96 rounded-full bg-blue-500/15 dark:bg-blue-600/20 blur-[120px]" />
          <div className="absolute top-32 left-10 h-80 w-80 rounded-full bg-cyan-400/15 dark:bg-cyan-500/15 blur-[110px]" />
        </div>

        <div className="container relative z-10 mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 items-center gap-10 lg:gap-8">
            {/* ستون متن و دکمه‌ها */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-right">
              <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 dark:bg-blue-950/70 px-4 py-1.5 text-xs font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 shadow-sm">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>متصل به زیرساخت سامانه مرکزی barname.utcms.ir</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-slate-900 dark:text-white">
                صدور هوشمند و سریع{' '}
                <span className="bg-gradient-to-l from-blue-600 via-cyan-500 to-indigo-600 dark:from-blue-400 dark:via-cyan-300 dark:to-indigo-400 bg-clip-text text-transparent">
                  بارنامه شهری
                </span>{' '}
                بدون خطا و معطلی
              </h1>

              <p className="text-sm sm:text-base leading-8 text-slate-600 dark:text-slate-300 max-w-2xl mx-auto lg:mx-0">
                دیگر نگران قطعی‌های مکرر و خطاهای زمان‌بر هنگام ثبت بارنامه نباشید. اطلاعات بار و ناوگان خود را یک‌بار در محیطی روان وارد کنید تا دستیار هوشمند ما بارنامه قانونی شما را ثبت کرده و{' '}
                <strong className="text-slate-900 dark:text-white">
                  کد رهگیری یکتا
                </strong>{' '}
                را به‌صورت زنده تحویل دهد.
              </p>

              {/* دکمه‌های اقدام سه‌بعدی */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-4 pt-2">
                <Link
                  href="/dashboard/waybill/new"
                  className="inline-flex items-center gap-2.5 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-6 py-3.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-800 dark:border-b-blue-950 shadow-[0_14px_28px_-8px_rgba(37,99,235,0.65)] transition-all duration-200 hover:-translate-y-1 hover:brightness-110 active:translate-y-0.5 active:border-b-2"
                >
                  <FileCheck2 className="h-5 w-5" />
                  <span>شروع ثبت بارنامه جدید</span>
                  <ArrowLeft className="h-4 w-4" />
                </Link>

                <Link
                  href="/download-app"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 px-5 py-3.5 text-sm font-semibold text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/15 border-b-4 border-b-slate-300 dark:border-b-black shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/50 active:translate-y-0.5 active:border-b-2"
                >
                  <Smartphone className="h-4 w-4 text-blue-600 dark:text-cyan-400" />
                  <span>دانلود اپ اندروید پیامک‌خوان</span>
                </Link>
              </div>

              {/* آمارهای اعتمادساز پایین Hero */}
              <div className="grid grid-cols-3 gap-3 pt-4 max-w-lg mx-auto lg:mx-0">
                {[
                  { value: 'لحظه‌ای', label: 'گزارش زنده وضعیت ثبت' },
                  { value: '۳۱ استان', label: 'پوشش سراسری شهرها' },
                  { value: 'خودکار', label: 'دریافت کد پیامکی OTP' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl bg-white/80 dark:bg-slate-900/70 p-3 border border-slate-200/80 dark:border-white/10 border-b-2 border-b-slate-300 dark:border-b-slate-950 shadow-sm"
                  >
                    <div className="text-base sm:text-lg font-bold text-blue-600 dark:text-blue-400">
                      {stat.value}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {stat.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* ستون صحنه سه‌بعدی Three.js */}
            <div className="lg:col-span-6">
              <div className="relative rounded-3xl bg-gradient-to-b from-white/70 to-slate-100/80 dark:from-slate-900/75 dark:to-[#070d1d]/90 p-2 border border-slate-200/90 dark:border-blue-500/20 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_25px_60px_-15px_rgba(15,23,42,0.18)] dark:shadow-[0_30px_70px_-15px_rgba(0,0,0,0.85)] backdrop-blur-xl">
                {/* برچسب شناور وضعیت سیستم روی صحنه 3D */}
                <div className="pointer-events-none absolute top-5 right-5 z-10 flex items-center gap-2 rounded-xl bg-white/90 dark:bg-slate-950/85 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/10 shadow-md backdrop-blur-md">
                  <span className="h-2 w-2 rounded-full bg-cyan-500 animate-ping" />
                  <span>نمای تعاملی سه‌بعدی ناوگان</span>
                </div>

                <LogisticsScene3D />

                {/* راهنمای تعامل با موس */}
                <div className="pointer-events-none absolute bottom-4 left-4 z-10 rounded-lg bg-white/80 dark:bg-slate-950/75 px-3 py-1 text-[11px] text-slate-500 dark:text-slate-400 border border-slate-200/70 dark:border-white/10 backdrop-blur-md">
                  موس را روی صحنه حرکت دهید
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* بخش ۲: کارت‌های مزایا و حل دغدغه رانندگان */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              چرا رانندگان و شرکت‌ها از این پلتفرم استفاده می‌کنند؟
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 mt-3">
              طراحی‌شده برای رفع پیچیدگی‌های فنی، تسریع صدور اسناد قانونی و اطمینان از تداوم سهمیه سوخت ناوگان
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="group rounded-2xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-800/70 dark:to-slate-900/90 p-6 border border-slate-200/90 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_18px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-[0_20px_35px_-15px_rgba(0,0,0,0.85)] transition-all duration-300 hover:-translate-y-2 hover:border-blue-400/50"
                >
                  <div
                    className={`mb-5 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${item.color} text-white border-t border-white/40 border-b-4 border-b-black/25 shadow-lg ${item.shadow} transition-transform duration-300 group-hover:scale-110`}
                  >
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2.5">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-7 text-slate-600 dark:text-slate-400">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* بخش ۳: مراحل گام‌به‌گام صدور بارنامه */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="rounded-3xl bg-gradient-to-b from-slate-100 to-slate-200/60 dark:from-slate-900/90 dark:to-[#070c1a] p-8 sm:p-12 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-black shadow-xl">
            <div className="text-center max-w-2xl mx-auto mb-12">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                نحوه عملکرد سیستم در ۳ گام ساده
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                فرآیند پردازش در پس‌زمینه انجام می‌شود و مراحل آن لحظه‌به‌لحظه در پنل شما نمایش داده خواهد شد
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {steps.map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.step}
                    className="relative rounded-2xl bg-white dark:bg-slate-900/90 p-6 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-md"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-500/30">
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="text-3xl font-black text-slate-200 dark:text-slate-800 select-none">
                        {s.step}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mb-2">
                      {s.title}
                    </h3>
                    <p className="text-sm leading-7 text-slate-600 dark:text-slate-400">
                      {s.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* بخش ۴: مدارک و پیش‌نیازهای قانونی */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                مدارک و پیش‌نیازهای قانونی صدور بارنامه
              </h2>
              <p className="text-sm leading-7 text-slate-600 dark:text-slate-400">
                برای جلوگیری از خطای ثبت یا باطل شدن سهمیه سوخت، پیش از ثبت اولین بارنامه از تکمیل بودن این موارد در سامانه مرکزی اطمینان حاصل کنید.
              </p>

              <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/35 p-4 border border-amber-200 dark:border-amber-500/30 flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-xs leading-6 text-amber-900 dark:text-amber-200">
                  <strong>نکته حیاتی:</strong> تا زمانی که مالک خودرو، راننده را در سامانه{' '}
                  <span className="font-mono" dir="ltr">
                    utcms.ir
                  </span>{' '}
                  معرفی نکرده و راننده آن را تأیید ننماید، امکان صدور بارنامه برای پلاک وجود نخواهد داشت.
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {prerequisites.map((req) => (
                <div
                  key={req}
                  className="flex items-start gap-3 rounded-2xl bg-white dark:bg-slate-900/80 p-4 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-sm"
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
                  <span className="text-sm leading-6 text-slate-700 dark:text-slate-200">
                    {req}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* بخش ۵: سوالات متداول (FAQ) */}
      <section className="py-12 pb-8">
        <div className="container mx-auto px-4 max-w-3xl">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              سوالات متداول رانندگان
            </h2>
          </div>

          <div className="space-y-3">
            {faqs.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 overflow-hidden transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-right text-sm sm:text-base font-bold text-slate-900 dark:text-white cursor-pointer"
                  >
                    <span>{faq.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400 transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-sm leading-7 text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-white/5">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}