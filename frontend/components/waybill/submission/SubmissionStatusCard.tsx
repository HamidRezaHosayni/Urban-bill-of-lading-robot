'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, Copy, Hash, Loader2, Lock,
  MessageSquare, RotateCcw, ShieldAlert, Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Driver } from '../types';
import { cn, formatCountdown, msLeft } from '../utils';
import { useNow } from './useNow';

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

export default function SubmissionStatusCard({
  driver, onRetry, retrying = false,
}: { driver: Driver; onRetry?: () => void; retrying?: boolean }) {
  const timed = ['awaiting_otp', 'locked', 'blocked'].includes(driver.botStatus);
  useNow(1000, timed);

  const otpActive = driver.botStatus === 'awaiting_otp' && msLeft(driver.otpExpiresAt) > 0;
  const lockActive = msLeft(driver.lockedUntil) > 0;
  const quotaLeft = Math.max(0, driver.otpDailyLimit - driver.otpRequestsToday);

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); toast.success('کپی شد.'); }
    catch { toast.error('کپی ممکن نشد.'); }
  };

  const Retry = () => onRetry ? (
    <button type="button" onClick={onRetry} disabled={retrying}
      className="flex cursor-pointer items-center gap-2 rounded-lg border-t border-cyan-300/60 border-b-4 border-b-cyan-800 bg-gradient-to-b from-cyan-500 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 dark:border-b-cyan-950">
      {retrying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}
      تلاش مجدد
    </button>
  ) : null;

  const QuotaBar = () => (
    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[11px] dark:border-white/10 dark:bg-slate-950/60">
      <span className="text-slate-500 dark:text-slate-400">درخواست کد امروز</span>
      <span className={cn('font-bold tabular-nums',
        quotaLeft === 0 ? 'text-rose-600 dark:text-rose-400'
          : quotaLeft === 1 ? 'text-amber-600 dark:text-amber-400'
          : 'text-emerald-600 dark:text-emerald-400')}>
        {driver.otpRequestsToday} از {driver.otpDailyLimit}
      </span>
    </div>
  );

  if (driver.botStatus === 'queued' || driver.botStatus === 'running') {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
        <Loader2 className="h-6 w-6 shrink-0 animate-spin text-blue-600 dark:text-blue-400" />
        <div>
          <p className="text-sm font-bold text-blue-800 dark:text-blue-200">
            {driver.botStatus === 'queued' ? 'در صف ارسال' : 'در حال ثبت در سامانه مرکزی…'}
          </p>
          <p className="mt-0.5 text-xs text-blue-700/80 dark:text-blue-300/80">ربات حداکثر ۳ تلاش می‌کند.</p>
        </div>
      </div>
    );
  }

  if (driver.botStatus === 'blocked') {
    return (
      <div className="space-y-3 rounded-2xl border border-rose-300 border-b-4 border-b-rose-400 bg-rose-50 p-4 dark:border-rose-500/40 dark:border-b-rose-950 dark:bg-rose-500/10">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
            <ShieldAlert className="h-5 w-5" />
            {driver.lockReason === 'daily_otp_limit' ? 'سقف درخواست کد امروز پر شد' : 'حساب مسدود است'}
          </p>
          {lockActive && <TimeLeft iso={driver.lockedUntil} className="text-lg font-bold text-rose-900 dark:text-rose-100" />}
        </div>
        <p className="text-xs leading-6 text-rose-700 dark:text-rose-300">{driver.lastError}</p>
        <QuotaBar />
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
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              {otpActive ? 'پیامک ارسال شد' : 'مهلت کد تمام شد'}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
              {otpActive ? 'کد را وارد کنید؛ در غیر این صورت دوباره درخواست دهید.' : 'می‌توانید دوباره درخواست دهید.'}
            </p>
          </div>
        </div>

        {driver.otpWrongCount > 0 && (
          <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5 text-[11px] leading-5 text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-300">
            ⚠️ یک بار کد اشتباه وارد شده. اگر بار دوم هم اشتباه باشد، حساب <b>۱۰ ساعت</b> مسدود می‌شود.
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 dark:border-white/10 dark:bg-slate-950/60">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Hash className="h-3.5 w-3.5" />شناسه سند
            </span>
            <span className="flex items-center gap-1.5">
              <span dir="ltr" className="font-mono text-xs font-bold text-slate-900 dark:text-white">{driver.documentId || '—'}</span>
              {driver.documentId && (
                <button type="button" onClick={() => copy(driver.documentId!)} aria-label="کپی"
                  className="cursor-pointer rounded p-1 text-slate-400 hover:text-emerald-600"><Copy className="h-3.5 w-3.5" /></button>
              )}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 dark:border-amber-500/30 dark:bg-amber-500/10">
            <span className="flex items-center gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
              <Clock className="h-3.5 w-3.5" />مهلت کد
            </span>
            <TimeLeft iso={driver.otpExpiresAt} className="text-sm font-bold text-amber-800 dark:text-amber-200" />
          </div>
        </div>
        <QuotaBar />
        {!otpActive && <Retry />}
      </div>
    );
  }

  if (driver.botStatus === 'locked') {
    return (
      <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200">
            <Lock className="h-5 w-5" />
            {lockActive ? 'فاصله زمانی بین دو ثبت' : 'قفل پایان یافت'}
          </span>
          {lockActive && <TimeLeft iso={driver.lockedUntil} className="text-xl font-bold text-amber-900 dark:text-amber-100" />}
        </div>
        {!lockActive && <Retry />}
      </div>
    );
  }

  if (driver.botStatus === 'success') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <span className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-5 w-5" />بارنامه ثبت نهایی شد
        </span>
        <span dir="ltr" className="font-mono text-sm font-bold text-emerald-900 dark:text-emerald-100">{driver.trackingCode || '—'}</span>
      </div>
    );
  }

  if (driver.botStatus === 'failed') {
    return (
      <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
            <AlertTriangle className="h-5 w-5" />
            ثبت ناموفق {driver.lastStage ? `(${driver.lastStage})` : ''}
          </p>
          <p className="mt-1.5 text-xs leading-6 text-rose-700 dark:text-rose-300">{driver.lastError}</p>
          {driver.lastWarning && (
            <p className="mt-1.5 text-[11px] leading-5 text-amber-700 dark:text-amber-300">{driver.lastWarning}</p>
          )}
          <p className="mt-1.5 text-[11px] text-slate-600 dark:text-slate-400">
            این خطا حساب را قفل نمی‌کند — می‌توانید فوراً دوباره تلاش کنید.
          </p>
        </div>
        <QuotaBar />
        <Retry />
      </div>
    );
  }

  if (driver.botStatus === 'pending' && ['otp_window_elapsed', 'lock_released'].includes(driver.lastStage ?? '')) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-slate-950/50">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <Unlock className="h-5 w-5 text-emerald-500" />آماده ارسال مجدد
        </p>
        <QuotaBar />
        <Retry />
      </div>
    );
  }

  return null;
}