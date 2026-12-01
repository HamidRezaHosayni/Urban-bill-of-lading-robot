'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, Copy, Hash, Loader2, Lock, MessageSquare, ShieldAlert,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Driver } from '../types';
import { cn, formatCountdown, msLeft } from '../utils';

export function TimeLeft({ iso, className }: { iso?: string | null; className?: string }) {
  const [ms, setMs] = useState(() => msLeft(iso));
  useEffect(() => {
    setMs(msLeft(iso));
    if (!iso) return;
    const t = setInterval(() => setMs(msLeft(iso)), 1000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return null;
  return <span className={cn('font-mono tabular-nums', className)}>{ms > 0 ? formatCountdown(ms) : '۰:۰۰'}</span>;
}

export default function SubmissionStatusCard({ driver }: { driver: Driver }) {
  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success('کپی شد.');
    } catch { toast.error('کپی ممکن نشد.'); }
  };

  if (driver.botStatus === 'queued' || driver.botStatus === 'running') {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
        <Loader2 className="h-6 w-6 shrink-0 animate-spin text-blue-600 dark:text-blue-400" />
        <div>
          <p className="text-sm font-bold text-blue-800 dark:text-blue-200">
            {driver.botStatus === 'queued' ? 'در صف ارسال بارنامه' : 'در حال ثبت در سامانه مرکزی…'}
          </p>
          <p className="mt-0.5 text-xs text-blue-700/80 dark:text-blue-300/80">
            ربات در حال ورود، حل کپچا و تکمیل فرم ۱۰ مرحله‌ای است. این کار تا یک دقیقه طول می‌کشد.
          </p>
        </div>
      </div>
    );
  }

  if (driver.botStatus === 'awaiting_otp') {
    return (
      <div className="space-y-3 rounded-2xl border border-emerald-200 border-b-4 border-b-emerald-300 bg-gradient-to-l from-emerald-50 to-white p-4 dark:border-emerald-500/30 dark:border-b-emerald-950 dark:from-emerald-950/30 dark:to-slate-900/80">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-lg">
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">ثبت اولیه موفق بود — پیامک ارسال شد</p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              کد تأیید به شماره راننده پیامک شد. تأیید کد در مرحله بعد فعال می‌شود.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-950/60">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Hash className="h-3.5 w-3.5" />
              شناسه سند
            </span>
            <span className="flex items-center gap-1.5">
              <span dir="ltr" className="font-mono text-xs font-bold text-slate-900 dark:text-white">{driver.documentId || '—'}</span>
              {driver.documentId && (
                <button type="button" onClick={() => copy(driver.documentId!)} aria-label="کپی شناسه سند"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-emerald-600">
                  <Copy className="h-3.5 w-3.5" />
                </button>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
            <span className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />
              اعتبار کد پیامکی
            </span>
            <TimeLeft iso={driver.otpExpiresAt} className="text-sm font-bold text-amber-800 dark:text-amber-200" />
          </div>
        </div>
      </div>
    );
  }

  if (driver.botStatus === 'success') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <span className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-5 w-5" />
          بارنامه ثبت نهایی شد
        </span>
        <span dir="ltr" className="font-mono text-sm font-bold text-emerald-900 dark:text-emerald-100">{driver.trackingCode}</span>
      </div>
    );
  }

  if (driver.botStatus === 'locked') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-500/30 dark:bg-amber-500/10">
        <span className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200">
          <Lock className="h-5 w-5" />
          حساب این راننده موقتاً قفل است
        </span>
        <TimeLeft iso={driver.lockedUntil} className="text-base font-bold text-amber-900 dark:text-amber-100" />
      </div>
    );
  }

  if (driver.botStatus === 'blocked') {
    return (
      <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4 dark:border-rose-500/40 dark:bg-rose-500/10">
        <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
          <ShieldAlert className="h-5 w-5" />
          ارسال برای این حساب متوقف شد
        </p>
        <p className="mt-1.5 text-xs leading-6 text-rose-700 dark:text-rose-300">{driver.lastError}</p>
        <p className="mt-1 text-[11px] text-rose-600/80 dark:text-rose-400/80">
          ابتدا اسناد تأییدنشده را در سامانه مرکزی بررسی یا لغو کنید، سپس دوباره تلاش کنید.
        </p>
      </div>
    );
  }

  if (driver.botStatus === 'failed') {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
        <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
          <AlertTriangle className="h-5 w-5" />
          ثبت اولیه ناموفق بود {driver.lastStage ? `(${driver.lastStage})` : ''}
        </p>
        <p className="mt-1.5 text-xs leading-6 text-rose-700 dark:text-rose-300">{driver.lastError}</p>
      </div>
    );
  }

  return null;
}