'use client';

import { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Clock, Loader2, Lock, RotateCcw, ShieldAlert, Truck, Unlock,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Driver } from '../types';
import { cn, formatCountdown, msLeft } from '../utils';
import { useNow } from './useNow';
import OtpEntryCard from './OtpEntryCard';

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

// کامپوننت تایمر ۲۴ ساعته
function BlockedTimer({ blockedAt }: { blockedAt?: string | null }) {
  const [remaining, setRemaining] = useState(() => {
    if (!blockedAt) return null;
    const elapsed = Date.now() - new Date(blockedAt).getTime();
    return Math.max(0, 24 * 3600 * 1000 - elapsed);
  });

  useEffect(() => {
    if (!blockedAt) return;
    const t = setInterval(() => {
      const elapsed = Date.now() - new Date(blockedAt).getTime();
      setRemaining(Math.max(0, 24 * 3600 * 1000 - elapsed));
    }, 1000);
    return () => clearInterval(t);
  }, [blockedAt]);

  if (remaining === null || remaining <= 0) return null;

  const hours = Math.floor(remaining / 3600000);
  const minutes = Math.floor((remaining % 3600000) / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);

  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 text-[11px] font-bold text-amber-700 dark:text-amber-300">
      <Clock className="h-3 w-3" />
      {hours}س {String(minutes).padStart(2, '0')}د {String(seconds).padStart(2, '0')}ث تا آزادسازی خودکار
    </span>
  );
}

export default function SubmissionStatusCard({
  driver, onRetry, retrying = false, onDone,
}: { driver: Driver; onRetry?: () => void; retrying?: boolean; onDone?: () => void }) {
  const timed = ['awaiting_otp', 'verifying', 'locked', 'blocked'].includes(driver.botStatus);
  useNow(1000, timed);

  const lockActive = msLeft(driver.lockedUntil) > 0;

  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); toast.success('کپی شد.'); }
    catch { toast.error('کپی ممکن نشد.'); }
  };

  const Retry = () => onRetry ? (
    <button type="button" onClick={onRetry} disabled={retrying}
      className="flex cursor-pointer items-center gap-2 rounded-lg border-t border-cyan-300/60 border-b-4 border-b-cyan-800 bg-gradient-to-b from-cyan-500 to-teal-600 px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 dark:border-b-cyan-950">
      {retrying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RotateCcw className="h-3.5 w-3.5" />}تلاش مجدد
    </button>
  ) : null;

  // ─── در سفر (تایمر شمارش معکوس) ───
  if (driver.botStatus === 'in_trip') {
    return (
      <div className="space-y-2 rounded-2xl border border-blue-300 border-b-4 border-b-blue-400 bg-blue-50 p-4 dark:border-blue-500/40 dark:border-b-blue-950 dark:bg-blue-500/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-bold text-blue-800 dark:text-blue-200">
            <Truck className="h-5 w-5" />
            در مسیر {driver.tripMode === 'return' ? 'برگشت' : 'رفت'}
          </p>
          <TimeLeft iso={driver.tripEndAt} className="text-lg font-bold text-blue-900 dark:text-blue-100" />
        </div>

        <div className="grid grid-cols-2 gap-2 text-[11px] sm:grid-cols-4">
          <div className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 dark:border-blue-500/25 dark:bg-blue-900/30">
            <div className="text-[10px] text-blue-600 dark:text-blue-400">مسیر</div>
            <div className="font-bold text-blue-900 dark:text-blue-100">
              {driver.barnameData?.source?.cityName} → {driver.barnameData?.destination?.cityName}
            </div>
          </div>
          <div className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 dark:border-blue-500/25 dark:bg-blue-900/30">
            <div className="text-[10px] text-blue-600 dark:text-blue-400">فاصله</div>
            <div className="font-bold tabular-nums text-blue-900 dark:text-blue-100">{driver.tripDistanceKm || 0} km</div>
          </div>
          <div className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 dark:border-blue-500/25 dark:bg-blue-900/30">
            <div className="text-[10px] text-blue-600 dark:text-blue-400">مدت سفر</div>
            <div className="font-bold tabular-nums text-blue-900 dark:text-blue-100">{driver.tripDurationMinutes || 0} دقیقه</div>
          </div>
          <div className="rounded-lg border border-blue-200 bg-white px-2.5 py-1.5 dark:border-blue-500/25 dark:bg-blue-900/30">
            <div className="text-[10px] text-blue-600 dark:text-blue-400">نوع بارنامه</div>
            <div className="font-bold text-blue-900 dark:text-blue-100">
              {driver.tripMode === 'return' ? '🔄 برگشت' : '➡️ رفت'}
            </div>
          </div>
        </div>

        <p className="text-[11px] leading-5 text-blue-700 dark:text-blue-300">
          پس از پایان تایمر، بارنامهٔ {driver.tripMode === 'return' ? 'رفت' : 'برگشت'} به‌صورت خودکار ثبت می‌شود.
        </p>
      </div>
    );
  }

  // ─── مسدود ───
  if (driver.botStatus === 'blocked') {
    const hasTimer = Boolean(driver.blockedAt);
    const reasonText =
      driver.lockReason === 'daily_otp_limit' ? 'سقف درخواست کد پر شد — چند بار بی‌پاسخ'
      : driver.lockReason === 'otp_wrong_twice' ? '۲ بار کد اشتباه وارد شد'
        : driver.lockReason === 'otp_unfulfilled_limit' ? 'چند بار کد وارد نشد'
          : 'حساب در سامانه مسدود شد';

    return (
      <div className="space-y-3 rounded-2xl border border-rose-300 border-b-4 border-b-rose-400 bg-rose-50 p-4 dark:border-rose-500/40 dark:border-b-rose-950 dark:bg-rose-500/10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
            <ShieldAlert className="h-5 w-5" />
            {reasonText}
          </p>
          {hasTimer && <BlockedTimer blockedAt={driver.blockedAt} />}
          {!hasTimer && lockActive && <TimeLeft iso={driver.lockedUntil} className="text-lg font-bold text-rose-900 dark:text-rose-100" />}
        </div>

        {driver.manualOnly && (
          <div className="rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            ⚠ این راننده در حالت «فقط دستی» است. ربات اجازه ارسال خودکار ندارد.
          </div>
        )}

        <p className="text-xs leading-6 text-rose-700 dark:text-rose-300">
          {driver.manualOnly
            ? 'برای ثبت بارنامه، از دکمه ارسال دستی (موشک 🔵) در ردیف راننده استفاده کنید.'
            : hasTimer
              ? 'با دکمه Power در همین ردیف، راننده را فعال کنید؛ یا صبر کنید تا پس از ۲۴ ساعت به‌صورت خودکار آزاد شود.'
              : 'با دکمه Power در همین ردیف، راننده را فعال کنید.'}
        </p>

        {driver.lastError && (
          <p className="text-[10px] leading-5 text-rose-500/90 dark:text-rose-400/80">علت: {driver.lastError}</p>
        )}
      </div>
    );
  }

  // ─── در انتظار OTP / در حال تأیید ───
  if (driver.botStatus === 'awaiting_otp' || driver.botStatus === 'verifying') {
    return <OtpEntryCard driver={driver} onDone={onDone ?? onRetry} />;
  }

  // ─── قفل موقت ───
  if (driver.botStatus === 'locked') {
    return (
      <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-500/40 dark:bg-amber-500/10">
        <div className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm font-bold text-amber-800 dark:text-amber-200">
            <Lock className="h-5 w-5" />{lockActive ? 'فاصله زمانی بین دو ثبت' : 'قفل پایان یافت'}
          </span>
          {lockActive && <TimeLeft iso={driver.lockedUntil} className="text-xl font-bold text-amber-900 dark:text-amber-100" />}
        </div>
        {!lockActive && <Retry />}
      </div>
    );
  }

  // ─── ثبت نهایی موفق ───
  if (driver.botStatus === 'success') {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
        <span className="flex items-center gap-2 text-sm font-bold text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="h-5 w-5" />بارنامه ثبت نهایی شد
        </span>
        {driver.trackingCode ? (
          <button type="button" onClick={() => copy(driver.trackingCode!)} title="کپی کد رهگیری"
            className="cursor-pointer font-mono text-sm font-bold text-emerald-900 underline-offset-4 hover:underline dark:text-emerald-100">
            {driver.trackingCode}
          </button>
        ) : (
          <span className="text-xs text-emerald-700/80 dark:text-emerald-300/80">کد رهگیری بعداً خوانده می‌شود</span>
        )}
      </div>
    );
  }

  // ─── ناموفق ───
  if (driver.botStatus === 'failed') {
    return (
      <div className="space-y-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 dark:border-rose-500/30 dark:bg-rose-500/10">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold text-rose-800 dark:text-rose-200">
            <AlertTriangle className="h-5 w-5" />ثبت ناموفق {driver.lastStage ? `(${driver.lastStage})` : ''}
          </p>
          <p className="mt-1.5 text-xs leading-6 text-rose-700 dark:text-rose-300">{driver.lastError}</p>
          {driver.lastWarning && <p className="mt-1.5 text-[11px] leading-5 text-amber-700 dark:text-amber-300">{driver.lastWarning}</p>}
        </div>
        <Retry />
      </div>
    );
  }

  // ─── آماده ارسال مجدد ───
  if (driver.botStatus === 'pending' && ['otp_window_elapsed', 'lock_released', 'activated_by_user', 'repaired', 'auto_released_24h'].includes(driver.lastStage ?? '')) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 dark:border-white/10 dark:bg-slate-950/50">
        <p className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-100">
          <Unlock className="h-5 w-5 text-emerald-500" />آماده ارسال مجدد
        </p>
        {driver.manualOnly && (
          <div className="rounded-lg border border-amber-300/70 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            ⚠ این راننده در حالت «فقط دستی» است. ربات اجازه ارسال خودکار ندارد.
          </div>
        )}
        <Retry />
      </div>
    );
  }

  return null;
}