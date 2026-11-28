'use client';
// این فایل برای این هست که زمانی که کابر ثبت نام کرد و حساب خود را تایید کرد یعنی با لینکی که با ایمیل ان ارسال میشود واردشد
// بعد از تایید هویت این صفحه به ان نمایش داده میشود که حساب شما تایید شده است 
import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  LogIn,
  Home,
} from 'lucide-react';

function ActivationContent() {
  const searchParams = useSearchParams();
  const status = searchParams.get('status') || 'success';

  const statusConfig: Record<
    string,
    {
      title: string;
      description: string;
      icon: typeof CheckCircle2;
      iconBg: string;
    }
  > = {
    success: {
      title: 'حساب کاربری شما با موفقیت فعال شد',
      description:
        'ایمیل شما تایید گردید و حساب کاربری‌تان اکنون فعال است. می‌توانید وارد پنل کاربری خود شوید.',
      icon: CheckCircle2,
      iconBg: 'from-emerald-500 to-teal-600 border-b-emerald-900',
    },
    already_active: {
      title: 'حساب کاربری شما قبلاً فعال شده است',
      description:
        'این حساب کاربری پیش‌تر تایید و فعال شده است. نیازی به فعال‌سازی مجدد نیست و می‌توانید وارد شوید.',
      icon: AlertTriangle,
      iconBg: 'from-amber-500 to-orange-600 border-b-amber-900',
    },
    invalid: {
      title: 'لینک فعال‌سازی نامعتبر است',
      description:
        'شناسه ارسال‌شده در لینک صحیح نیست. لطفاً لینک موجود در ایمیل خود را به‌درستی باز کنید.',
      icon: XCircle,
      iconBg: 'from-rose-500 to-red-600 border-b-rose-900',
    },
    not_found: {
      title: 'کاربری با این مشخصات یافت نشد',
      description:
        'حساب کاربری مرتبط با این لینک در سامانه وجود ندارد. لطفاً مجدداً ثبت‌نام کنید.',
      icon: XCircle,
      iconBg: 'from-rose-500 to-red-600 border-b-rose-900',
    },
    error: {
      title: 'خطا در فعال‌سازی حساب کاربری',
      description:
        'مشکلی در سرور هنگام فعال‌سازی حساب رخ داده است. لطفاً دقایقی دیگر دوباره تلاش کنید.',
      icon: XCircle,
      iconBg: 'from-rose-500 to-red-600 border-b-rose-900',
    },
  };

  const current = statusConfig[status] || statusConfig.error;
  const Icon = current.icon;

  return (
    <div className="relative flex min-h-[calc(100vh-160px)] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-3xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-900/95 dark:to-[#070d1d] p-8 sm:p-10 text-center border border-slate-200 dark:border-white/15 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_25px_55px_-15px_rgba(15,23,42,0.18)] dark:shadow-[0_30px_60px_-15px_rgba(0,0,0,0.9)]">
        <div
          className={`mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br ${current.iconBg} text-white border-t border-white/40 border-b-4 shadow-lg`}
        >
          <Icon className="h-9 w-9" />
        </div>

        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white mb-3">
          {current.title}
        </h1>
        <p className="text-sm leading-7 text-slate-600 dark:text-slate-400 mb-8">
          {current.description}
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/login"
            className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-6 py-3 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-800 dark:border-b-blue-950 shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2"
          >
            <LogIn className="h-4 w-4" />
            <span>ورود به حساب کاربری</span>
          </Link>

          <Link
            href="/"
            className="flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-white to-slate-100 dark:from-slate-800 dark:to-slate-900 px-5 py-3 text-sm font-semibold text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/15 border-b-4 border-b-slate-300 dark:border-b-black transition-all hover:-translate-y-0.5"
          >
            <Home className="h-4 w-4" />
            <span>صفحه اصلی</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AccountActivatedPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
          در حال بررسی وضعیت حساب...
        </div>
      }
    >
      <ActivationContent />
    </Suspense>
  );
}