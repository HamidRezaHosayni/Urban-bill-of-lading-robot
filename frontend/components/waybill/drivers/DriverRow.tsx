'use client';

import { useState } from 'react';

import {
  ArrowLeftRight, BadgeCheck, BarChart3, Check, ChevronDown, Copy, CreditCard,
  Hash, MapPin, Package, Pencil, Phone, Power, PowerOff, Send, ShieldAlert, Trash2, Truck, Users, X,
} from 'lucide-react';
import { createPortal } from 'react-dom';

import { toast } from 'sonner';
import type { Driver, DriverSubmissionStats } from '../types';
import { EMPTY_SUBMISSION_STATS } from '../types';
import {
  cn, driverFullName, faDate, faDateTime, formatMoney, initials, msLeft, plateParts, totalWeight, tehranDayKey,
} from '../utils';
import DriverStatusBadge, { STATUS_META } from './DriverStatusBadge';
import { TimeLeft } from '../submission/SubmissionStatusCard';
import { useNow } from '../submission/useNow';
import OtpInlineForm from '../submission/OtpInlineForm';
import { api } from '@/services/api';

function PlateChip({ driver }: { driver: Driver }) {
  const plate = plateParts(driver.barnameData);
  return (
    <span dir="ltr" className="drv-plate inline-flex h-7 items-stretch overflow-hidden rounded-md border border-slate-400/70 text-slate-900" title="پلاک خودرو">
      <span className="flex w-4 flex-col items-center justify-center bg-gradient-to-b from-blue-700 to-blue-900 text-[6px] font-bold leading-tight text-white">I.R.</span>
      <span className="flex items-center gap-1 px-1.5 font-mono text-[11px] font-bold tabular-nums">
        <span>{plate.left}</span>
        <span className="rounded-sm bg-slate-900/5 px-1">{plate.letter}</span>
        <span>{plate.right}</span>
        <span className="border-l border-slate-400 pl-1 text-[10px]">{plate.iran}</span>
      </span>
    </span>
  );
}

function MetaItem({ icon: Icon, label, value, ltr }: { 
  icon: typeof Phone; 
  label: string; 
  value: string; 
  ltr?: boolean 
}) {
  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </span>
      <span 
        title={value}
        className={cn(
          'mt-0.5 block truncate text-xs font-semibold text-slate-800 dark:text-slate-100',
          ltr && 'font-mono tabular-nums'
        )}
      >
        {ltr ? (
          <span dir="ltr" className="inline-block w-full text-left">
            {value}
          </span>
        ) : (
          value
        )}
      </span>
    </div>
  );
}

function StatCounter({ stats, daily }: { stats: DriverSubmissionStats; daily?: Driver }) {
  const { total, success, failed, otpUnfulfilled, otpWrong } = stats;
  const dailyLimit = daily?.dailySendLimit || 0;
  const dailyCount = daily?.dailySendCount || 0;
  const isDailyLimited = dailyLimit > 0;
  const dailyFull = isDailyLimited && dailyCount >= dailyLimit;

  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
        <BarChart3 className="h-3 w-3" />آمار ارسال
      </span>
      <div className="mt-0.5 flex flex-wrap items-center gap-1">
        <span className="rounded-md bg-slate-500/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-slate-700 dark:text-slate-200" title="کل تلاش‌ها">
          کل: {total}
        </span>
        <span className="rounded-md bg-emerald-500/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300" title="ارسال موفق">
          ✓ {success}
        </span>
        <span className="rounded-md bg-rose-500/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-rose-700 dark:text-rose-300" title="ارسال ناموفق">
          ✗ {failed}
        </span>
        {otpUnfulfilled > 0 && (
          <span className="rounded-md bg-amber-500/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-amber-700 dark:text-amber-300" title="بارنامه صادر شده ولی OTP وارد نشده">
            ⏳ {otpUnfulfilled}
          </span>
        )}
        {otpWrong > 0 && (
          <span className="rounded-md bg-red-500/12 px-1.5 py-0.5 text-[11px] font-bold tabular-nums text-red-700 dark:text-red-300" title="کد OTP اشتباه وارد شده">
            ❌ {otpWrong}
          </span>
        )}
        {isDailyLimited && (
          <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
            dailyFull ? 'bg-rose-500/12 text-rose-700 dark:text-rose-300' : 'bg-blue-500/12 text-blue-700 dark:text-blue-300')}
            title={dailyFull ? 'سقف روزانه پر شده' : `سقف روزانه: ${dailyCount}/${dailyLimit}`}>
            {dailyCount}/{dailyLimit}
          </span>
        )}
        <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums',
          (daily?.otpFailureCount || 0) >= 2 ? 'bg-red-600/15 text-red-700 dark:text-red-300'
            : (daily?.otpFailureCount || 0) === 1 ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
            : 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300')}
          title="خطاهای OTP امروز">
          خطا: {daily?.otpFailureCount || 0}/2
        </span>
      </div>
    </div>
  );
}

function DetailBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-white/5 dark:bg-slate-900/60">
      <h4 className="mb-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400">{title}</h4>
      <div className="space-y-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">{children}</div>
    </div>
  );
}

function SubmissionNote({ driver }: { driver: Driver }) {
  const otpActive = driver.botStatus === 'awaiting_otp' && msLeft(driver.otpExpiresAt) > 0;
  const dailyLimit = driver.dailySendLimit || 0;
  const dailyCount = driver.dailySendCount || 0;
  const dailyFull = dailyLimit > 0 && dailyCount >= dailyLimit;

  if (dailyFull && driver.botStatus !== 'blocked') {
    return (
      <div className="border-t border-rose-300/60 bg-rose-50/70 px-4 py-2 dark:border-rose-500/20 dark:bg-rose-500/5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-rose-700 dark:text-rose-300">
          <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-bold text-rose-700 dark:text-rose-300">
            ⚠ سقف ارسال روزانه پر شده ({dailyCount}/{dailyLimit})
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-rose-600 dark:text-rose-400">
          این راننده نمی‌تواند از حد مجاز عبور کند. آمار را صفر کنید یا سقف را افزایش دهید.
        </p>
      </div>
    );
  }

  if (driver.manualOnly && driver.botStatus !== 'blocked') {
    return (
      <div className="border-t border-amber-300/60 bg-amber-50/70 px-4 py-2 dark:border-amber-500/20 dark:bg-amber-500/5">
        <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-amber-700 dark:text-amber-300">
          <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">
            ⚠ این راننده باید دستی ثبت شود
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-5 text-amber-600 dark:text-amber-400">
          ربات اجازه ارسال خودکار ندارد. از دکمه ارسال دستی (موشک 🔵) در همین ردیف استفاده کنید.
          پس از ثبت موفق، راننده به حالت عادی بازمی‌گردد.
        </p>
      </div>
    );
  }

  if (driver.otpWrongCount > 0 && otpActive) {
    return (
      <div className="border-t border-rose-200/60 bg-rose-50/70 px-4 py-2 text-[11px] leading-5 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/5 dark:text-rose-300">
        یک بار کد اشتباه وارد شده — ارسال خودکار متوقف است؛ کد درست را دستی وارد کنید.
      </div>
    );
  }

  if (driver.otpRequestsToday > 0 && driver.botStatus !== 'awaiting_otp') {
    return (
      <div className="border-t border-slate-200/60 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-600 dark:border-white/5 dark:bg-slate-950/40 dark:text-slate-400">
        درخواست کد امروز: <b className="tabular-nums">{driver.otpRequestsToday}</b> از {driver.otpDailyLimit}
      </div>
    );
  }

  if (driver.botStatus === 'failed' && driver.lastWarning) {
    return (
      <div className="border-t border-amber-200/60 bg-amber-50/70 px-4 py-2 text-[11px] leading-5 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-300">{driver.lastWarning}</div>
    );
  }
  return null;
}

export default function DriverRow({
  driver, index, onEdit, onDelete, onSend, onToggle, onRefresh, onReturnTrip, mode = 'manage',
  selectable = false, selected = false, onSelectChange,
}: {
  driver: Driver; index: number;
  onEdit?: (driver: Driver) => void; onDelete?: (driver: Driver) => void;
  onSend?: (driver: Driver) => void; onToggle?: (driver: Driver) => void; onRefresh?: () => void;
  onReturnTrip?: (driver: Driver) => void;
  mode?: 'manage' | 'send'; selectable?: boolean; selected?: boolean;
  onSelectChange?: (driverId: string, checked: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const b = driver.barnameData;
  const meta = STATUS_META[driver.botStatus] ?? STATUS_META.pending;
  const stats = driver.submissionStats ?? EMPTY_SUBMISSION_STATS;
  const isActive = driver.isActive !== false;
  const isManualOnly = driver.manualOnly === true;
  const isReturnReady = driver.botStatus === 'success';

  const timed = ['awaiting_otp', 'verifying', 'locked', 'blocked', 'in_trip'].includes(driver.botStatus);
  useNow(1000, timed);

  const otpActive = driver.botStatus === 'awaiting_otp' && msLeft(driver.otpExpiresAt) > 0;
  const lockActive = msLeft(driver.lockedUntil) > 0;

  const sendDisabled =
    !isActive ||
    ['awaiting_otp', 'verifying', 'queued', 'running', 'blocked', 'in_trip'].includes(driver.botStatus);

  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true); toast.success('کپی شد.');
      setTimeout(() => setCopied(false), 1600);
    } catch { toast.error('کپی کردن ممکن نشد.'); }
  };

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const handleToggle = () => {
    const f = driver.otpFailureCount || 0;
    if (driver.botStatus === 'blocked' && f >= 2) { setConfirmOpen(true); return; }
    onToggle?.(driver);
  };

  const confirmActivate = async () => {
    setConfirmBusy(true);
    try {
      await api.post(`/driver/${driver._id}/toggle-active`, { confirm: true });
      toast.success('راننده فعال شد (فقط دستی).');
      setConfirmOpen(false); onRefresh?.();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'فعال‌سازی ناموفق بود.'); }
    finally { setConfirmBusy(false); }
  };

  return (
    <article
      className={cn('drv-row-in group relative overflow-hidden rounded-2xl border border-b-4 transition-all duration-200 hover:-translate-y-0.5',
      !isActive && 'opacity-75',
      isManualOnly
        ? 'border-amber-300 border-b-amber-400 bg-amber-50/50 hover:border-amber-400 dark:border-amber-500/30 dark:border-b-amber-950 dark:bg-amber-500/10 dark:hover:border-amber-500/40'
        : isReturnReady
          ? 'border-violet-300 border-b-violet-400 bg-violet-50/30 hover:border-violet-400 dark:border-violet-500/30 dark:border-b-violet-950 dark:bg-violet-500/10 dark:hover:border-violet-500/40'
          : isActive
            ? 'border-slate-200 border-b-slate-300 bg-white hover:border-blue-300 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/70 dark:hover:border-blue-500/40'
            : 'border-rose-200 border-b-rose-300 bg-rose-50/30 hover:border-rose-300 dark:border-rose-500/20 dark:border-b-rose-950 dark:bg-rose-950/20 dark:hover:border-rose-500/40')}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>

      <span className={cn('absolute inset-y-0 right-0 w-1',
        !isActive ? 'bg-slate-400' : isManualOnly ? 'bg-amber-500' : isReturnReady ? 'bg-violet-500' : meta.dot)} aria-hidden="true" />

      <div className="flex flex-col gap-3 p-3.5 pr-4 lg:flex-row lg:items-center lg:gap-4">
        {selectable && (
          <label className="flex shrink-0 cursor-pointer items-center justify-center">
            <input type="checkbox" checked={selected} onChange={(e) => onSelectChange?.(driver._id, e.target.checked)}
              className="h-4 w-4 cursor-pointer accent-cyan-600" aria-label={`انتخاب ${driverFullName(driver)}`} />
          </label>
        )}

        <div className="flex shrink-0 items-center gap-3 lg:w-52">
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold text-white ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900',
            !isActive ? 'from-slate-400 to-slate-500 ring-slate-300/50 grayscale' : isReturnReady ? 'from-violet-500 to-purple-600 ring-violet-300/50 dark:ring-violet-500/30' : `from-blue-500 to-cyan-500 ${meta.ring}`)}>
            {initials(b?.driverFirstName, b?.driverLastName)}
          </span>
          <div className="min-w-0">
            <p className={cn('truncate text-sm font-bold', !isActive ? 'text-slate-500 line-through dark:text-slate-400' : 'text-slate-900 dark:text-white')} title={driverFullName(driver)}>
              {driverFullName(driver)}
            </p>
            <p dir="ltr" className={cn('mt-0.5 text-right font-mono text-[11px] tabular-nums', !isActive ? 'text-slate-400 dark:text-slate-500' : 'text-slate-500 dark:text-slate-400')}>
              {driver.nationalCode}
            </p>
            {!isActive && (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-bold text-rose-600 dark:text-rose-400">
                <PowerOff className="h-2.5 w-2.5" />غیرفعال
              </span>
            )}
            {isReturnReady && (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-bold text-violet-600 dark:text-violet-400">
                <ArrowLeftRight className="h-2.5 w-2.5" />آماده برگشت
              </span>
            )}
            {driver.groupName && (
              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-violet-500/15 px-1.5 py-0.5 text-[9px] font-bold text-violet-600 dark:text-violet-400">
                <Users className="h-2.5 w-2.5" />{driver.groupName}
              </span>
            )}
          </div>
        </div>

         <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">      
         <div className="min-w-0">
            <span className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500"><Truck className="h-3 w-3" />پلاک</span>
            <span className="mt-0.5 block"><PlateChip driver={driver} /></span>
          </div>
          <MetaItem icon={Phone} label="همراه راننده" value={b?.driverMobile || '—'}  />
          <MetaItem icon={ArrowLeftRight} label="مسیر" value={`${b?.source?.cityName || '—'} ← ${b?.destination?.cityName || '—'}`} />
          <MetaItem icon={CreditCard} label="کرایه (ریال)" value={formatMoney(b?.rent) || '—'}  />
          <MetaItem icon={Package} label="کالا" value={`${b?.loadList?.length ?? 0} قلم · ${totalWeight(b?.loadList)} kg`} />
          <StatCounter stats={stats} daily={driver} />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 lg:flex-col lg:items-end lg:gap-2">
          <div className="flex flex-col items-start gap-1 lg:items-end">
            <DriverStatusBadge status={driver.botStatus} />
            <span className="text-[10px] text-slate-400 dark:text-slate-500">ثبت: {faDate(driver.createdAt)}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" onClick={() => setExpanded((v) => !v)} title="جزئیات کامل" aria-label="نمایش جزئیات"
              className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-500 transition-colors hover:border-slate-300 hover:text-slate-800 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:text-white">
              <ChevronDown className={cn('h-4 w-4 transition-transform', expanded && 'rotate-180')} />
            </button>

              {mode === 'send' && onToggle && (
              <button type="button" onClick={handleToggle} title={isActive ? 'غیرفعال کردن راننده' : 'فعال کردن راننده'}
                aria-label={isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                className={cn('cursor-pointer rounded-lg border p-2 transition-all hover:-translate-y-0.5',
                  isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100 hover:text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300'
                    : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300')}>
                {isActive ? <Power className="h-4 w-4" /> : <PowerOff className="h-4 w-4" />}
              </button>
            )}

            {/* دکمه موشک — فقط برای غیر از success */}
            {mode === 'send' && onSend && !isReturnReady && (
              <button type="button" onClick={() => onSend(driver)} disabled={sendDisabled}
                title={!isActive ? 'راننده غیرفعال است؛ ابتدا فعالش کنید' : sendDisabled ? 'در این وضعیت امکان ارسال نیست' : 'بازبینی و ارسال تکی بارنامه'}
                aria-label="ارسال تکی بارنامه"
                className="cursor-pointer rounded-lg border border-cyan-200 bg-cyan-50 p-2 text-cyan-600 transition-all hover:-translate-y-0.5 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300">
                <Send className="h-4 w-4" />
              </button>
            )}

            {/* دکمه برگشت — فقط برای success */}
            {mode === 'send' && onReturnTrip && isReturnReady && (
              <button type="button" onClick={() => onReturnTrip(driver)}
                title="آماده‌سازی بارنامه برگشت (مقصد → مبدأ)"
                aria-label="ثبت بارنامه برگشت"
                className="cursor-pointer rounded-lg border border-violet-200 bg-violet-50 p-2 text-violet-600 transition-all hover:-translate-y-0.5 hover:bg-violet-100 dark:border-violet-500/30 dark:bg-violet-500/10 dark:text-violet-300">
                <ArrowLeftRight className="h-4 w-4" />
              </button>
            )}

            {mode === 'manage' && (
              <>
                {onEdit && (
                  <button type="button" onClick={() => onEdit(driver)} title="ویرایش در تب جدید" aria-label="ویرایش راننده"
                    className="cursor-pointer rounded-lg border border-blue-200 bg-blue-50 p-2 text-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
                    <Pencil className="h-4 w-4" />
                  </button>
                )}
                {onDelete && (
                  <button type="button" onClick={() => onDelete(driver)} title="حذف راننده" aria-label="حذف راننده"
                    className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 transition-all hover:-translate-y-0.5 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {['awaiting_otp', 'verifying'].includes(driver.botStatus) && (
        <OtpInlineForm driver={driver} onDone={() => onRefresh?.()} />
      )}

      {driver.botStatus === 'locked' && lockActive && (
        <div className="flex items-center gap-2 border-t border-amber-200/60 bg-amber-50/70 px-4 py-2 text-[11px] text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-300">
          حساب توسط سامانه قفل است — <TimeLeft iso={driver.lockedUntil} className="font-bold" />
          <span className="mr-auto text-[10px] opacity-80">پس از پایان، ارسال آزاد می‌شود</span>
        </div>
      )}

      {driver.botStatus === 'in_trip' && driver.tripEndAt && (
        <div className="flex items-center gap-2 border-t border-blue-200/60 bg-blue-50/70 px-4 py-2 text-[11px] text-blue-700 dark:border-blue-500/20 dark:bg-blue-500/5 dark:text-blue-300">
          <Truck className="h-3.5 w-3.5" />
          <span>در مسیر {driver.tripMode === 'return' ? 'برگشت' : 'رفت'}:</span>
          <span className="font-bold">
            {driver.barnameData?.source?.cityName} → {driver.barnameData?.destination?.cityName}
          </span>
          <span className="mr-auto font-mono tabular-nums">
            <TimeLeft iso={driver.tripEndAt} />
          </span>
        </div>
      )}

      <SubmissionNote driver={driver} />

      {driver.trackingCode && (
        <div className="flex items-center gap-2 border-t border-emerald-200/60 bg-emerald-50/70 px-4 py-2 dark:border-emerald-500/20 dark:bg-emerald-500/5">
          <Hash className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span className="text-[11px] text-emerald-700 dark:text-emerald-300">کد رهگیری:</span>
          <span dir="ltr" className="font-mono text-xs font-bold tabular-nums text-emerald-800 dark:text-emerald-200">{driver.trackingCode}</span>
          <button type="button" onClick={() => copyValue(driver.trackingCode!)} aria-label="کپی کد رهگیری"
            className="cursor-pointer rounded p-1 text-emerald-600 hover:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-500/10">
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          {driver.sentAt && <span className="mr-auto text-[10px] text-emerald-600/80 dark:text-emerald-400/80">{faDateTime(driver.sentAt)}</span>}
        </div>
      )}

      {['failed', 'blocked'].includes(driver.botStatus) && driver.lastError && (
        <div className="border-t border-rose-200/60 bg-rose-50/70 px-4 py-2 text-[11px] leading-5 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/5 dark:text-rose-300">
          {driver.lastStage ? `[${driver.lastStage}] ` : ''}{driver.lastError}
        </div>
      )}

      {expanded && (
        <div className="drv-fade drv-scroll max-h-[32rem] space-y-2.5 overflow-y-auto border-t border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-950/40">
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
            <DetailBlock title="فرستنده">
              <p className="font-semibold text-slate-800 dark:text-slate-100">{b?.senderFirstName} {b?.senderLastName}</p>
              <p dir="ltr" className="text-right font-mono">{b?.senderMobile}</p>
              <p dir="ltr" className="text-right font-mono">کد ملی: {b?.senderNationalCode}</p>
              <p dir="ltr" className="text-right font-mono">کد پستی: {b?.senderPostalCode}</p>
            </DetailBlock>
            <DetailBlock title="گیرنده">
              <p className="font-semibold text-slate-800 dark:text-slate-100">{b?.receiverFirstName} {b?.receiverLastName}</p>
              <p dir="ltr" className="text-right font-mono">{b?.receiverMobile}</p>
              <p dir="ltr" className="text-right font-mono">کد ملی: {b?.receiverNationalCode}</p>
              <p dir="ltr" className="text-right font-mono">کد پستی: {b?.receiverPostalCode}</p>
            </DetailBlock>
            <DetailBlock title="مبدأ">
              <p className="flex items-start gap-1"><MapPin className="mt-0.5 h-3 w-3 shrink-0 text-emerald-500" />{b?.source?.address}</p>
              <p>{b?.source?.cityName} · شناسه {b?.source?.cityId}</p>
              <p dir="ltr" className="text-right font-mono">کد پستی: {b?.source?.postalCode}</p>
              <p>{b?.source?.coordinates?.length ?? 0} نقطه روی نقشه</p>
            </DetailBlock>
            <DetailBlock title="مقصد">
              <p className="flex items-start gap-1"><MapPin className="mt-0.5 h-3 w-3 shrink-0 text-rose-500" />{b?.destination?.address}</p>
              <p>{b?.destination?.cityName} · شناسه {b?.destination?.cityId}</p>
              <p dir="ltr" className="text-right font-mono">کد پستی: {b?.destination?.postalCode}</p>
              <p>{b?.destination?.coordinates?.length ?? 0} نقطه روی نقشه</p>
            </DetailBlock>
          </div>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <DetailBlock title="کد ملی راننده در بارنامه"><p dir="ltr" className="text-right font-mono">{b?.driverNationalCode}</p></DetailBlock>
            <DetailBlock title="شناسه کامیون"><p dir="ltr" className="text-right font-mono">{b?.truckId}</p></DetailBlock>
            <DetailBlock title="پیش‌کرایه / پس‌کرایه"><p dir="ltr" className="text-right font-mono">{formatMoney(b?.preRent) || '0'} / {formatMoney(b?.postRent) || '0'}</p></DetailBlock>
            <DetailBlock title="ارزش بار (ریال)"><p dir="ltr" className="text-right font-mono">{formatMoney(b?.value) || '—'}</p></DetailBlock>
          </div>
          <div className="overflow-hidden rounded-lg border border-slate-200 dark:border-white/5">
            <table className="w-full text-right text-[11px]">
              <thead className="bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                <tr>
                  <th className="px-2 py-1.5 font-medium">#</th>
                  <th className="px-2 py-1.5 font-medium">نام کالا</th>
                  <th className="px-2 py-1.5 font-medium">شناسه</th>
                  <th className="px-2 py-1.5 font-medium">وزن</th>
                  <th className="px-2 py-1.5 font-medium">بسته</th>
                  <th className="px-2 py-1.5 font-medium">تعداد</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-slate-900/60">
                {(b?.loadList ?? []).map((item, i) => (
                  <tr key={`${item.ID}-${i}`} className="border-t border-slate-100 dark:border-white/5">
                    <td className="px-2 py-1.5 text-slate-400">{i + 1}</td>
                    <td className="px-2 py-1.5 font-medium text-slate-800 dark:text-slate-100">{item.Name}</td>
                    <td className="px-2 py-1.5 font-mono">{item.ProductId}</td>
                    <td className="px-2 py-1.5 font-mono">{item.Wheight}</td>
                    <td className="px-2 py-1.5 font-mono">{item.PackTypeId}</td>
                    <td className="px-2 py-1.5 font-mono">{item.BoxNum}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {confirmOpen && createPortal(
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={() => setConfirmOpen(false)}>
          <div className="w-full max-w-md rounded-2xl border border-rose-300/50 bg-white p-4 shadow-2xl dark:border-rose-500/30 dark:bg-slate-900" onClick={(e) => e.stopPropagation()}>
            <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-rose-700 dark:text-rose-300">
              <ShieldAlert className="h-4 w-4" />هشدار مسدودی
            </h4>
            <p className="text-[12px] leading-6 text-slate-600 dark:text-slate-300">
              این راننده <b>{driver.otpFailureCount || 0}</b> بار خطای OTP داشته است.
              در صورت خطای مجدد، سامانه حساب را مسدود می‌کند. آیا مطمئنید؟
            </p>
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setConfirmOpen(false)}
                className="cursor-pointer rounded-lg border border-slate-200 px-3 py-1.5 text-[12px] dark:border-white/10">
                انصراف
              </button>
              <button type="button" onClick={confirmActivate} disabled={confirmBusy}
                className="cursor-pointer rounded-lg bg-rose-600 px-3 py-1.5 text-[12px] font-bold text-white disabled:opacity-50">
                {confirmBusy ? 'در حال فعال‌سازی…' : 'تایید و فعال‌سازی'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </article>
  );
}