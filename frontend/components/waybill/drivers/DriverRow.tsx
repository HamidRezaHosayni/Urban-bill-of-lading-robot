'use client';

import { useState } from 'react';
import {
  ArrowLeftRight, Check, ChevronDown, Copy, CreditCard, Hash,
  MapPin, Package, Pencil, Phone, Send, Trash2, Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Driver } from '../types';
import DriverStatusBadge, { STATUS_META } from './DriverStatusBadge';
import { cn, driverFullName, faDate, faDateTime, formatMoney, initials, msLeft, plateParts, totalWeight } from '../utils';
import { TimeLeft } from '../submission/SubmissionStatusCard';
import { useNow } from '../submission/useNow';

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

function MetaItem({ icon: Icon, label, value, ltr }: { icon: typeof Phone; label: string; value: string; ltr?: boolean }) {
  return (
    <div className="min-w-0">
      <span className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
        <Icon className="h-3 w-3" />
        {label}
      </span>
      <span dir={ltr ? 'ltr' : undefined} title={value}
        className={cn('mt-0.5 block truncate text-xs font-semibold text-slate-800 dark:text-slate-100', ltr && 'text-left font-mono tabular-nums')}>
        {value}
      </span>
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
  const lockActive = msLeft(driver.lockedUntil) > 0;

  if (driver.botStatus === 'blocked') {
    return (
      <div className="flex items-center gap-2 border-t border-rose-200/60 bg-rose-50/70 px-4 py-2 text-[11px] text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/5 dark:text-rose-300">
        {driver.lockReason === 'daily_otp_limit' ? 'سقف ۳ درخواست کد امروز پر شد' : 'حساب مسدود است'}
        {lockActive && <><span>—</span><TimeLeft iso={driver.lockedUntil} className="font-bold" /></>}
      </div>
    );
  }
  if (driver.otpWrongCount > 0 && otpActive) {
    return (
      <div className="border-t border-rose-200/60 bg-rose-50/70 px-4 py-2 text-[11px] leading-5 text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/5 dark:text-rose-300">
        یک بار کد اشتباه وارد شده — بار دوم اشتباه = ۱۰ ساعت مسدودی.
      </div>
    );
  }
  if (driver.otpRequestsToday > 0) {
    return (
      <div className="border-t border-slate-200/60 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-600 dark:border-white/5 dark:bg-slate-950/40 dark:text-slate-400">
        درخواست کد امروز: <b className="tabular-nums">{driver.otpRequestsToday}</b> از {driver.otpDailyLimit}
      </div>
    );
  }
  if (driver.botStatus === 'failed' && driver.lastWarning) {
    return (
      <div className="border-t border-amber-200/60 bg-amber-50/70 px-4 py-2 text-[11px] leading-5 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-300">
        {driver.lastWarning}
      </div>
    );
  }
  return null;
}


export default function DriverRow({
  driver, index, onEdit, onDelete, onSend,
}: {
  driver: Driver;
  index: number;
  onEdit: (driver: Driver) => void;
  onDelete: (driver: Driver) => void;
  onSend: (driver: Driver) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const b = driver.barnameData;
  const meta = STATUS_META[driver.botStatus] ?? STATUS_META.pending;


  const timed = ['awaiting_otp', 'locked', 'blocked'].includes(driver.botStatus);
  useNow(1000, timed);

  const otpActive = driver.botStatus === 'awaiting_otp' && msLeft(driver.otpExpiresAt) > 0;
  const lockActive = msLeft(driver.lockedUntil) > 0;
  const quotaFull = driver.otpRequestsToday >= driver.otpDailyLimit;

  const sendDisabled =
    ['queued', 'running', 'success', 'blocked'].includes(driver.botStatus) ||
    otpActive || lockActive || quotaFull;



  const copyValue = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success('کپی شد.');
      setTimeout(() => setCopied(false), 1600);
    } catch { toast.error('کپی کردن ممکن نشد.'); }
  };

  return (
    <article
      className="drv-row-in group relative overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-300 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/70 dark:hover:border-blue-500/40"
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
    >
      <span className={cn('absolute inset-y-0 right-0 w-1', meta.dot)} aria-hidden="true" />

      <div className="flex flex-col gap-3 p-3.5 pr-4 lg:flex-row lg:items-center lg:gap-4">
        <div className="flex shrink-0 items-center gap-3 lg:w-56">
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 text-sm font-bold text-white ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-900', meta.ring)}>
            {initials(b?.driverFirstName, b?.driverLastName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900 dark:text-white" title={driverFullName(driver)}>
              {driverFullName(driver)}
            </p>
            <p dir="ltr" className="mt-0.5 text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
              {driver.nationalCode}
            </p>
          </div>
        </div>

        <div className="grid flex-1 grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-5">
          <div className="min-w-0">
            <span className="flex items-center gap-1 text-[10px] text-slate-400 dark:text-slate-500">
              <Truck className="h-3 w-3" />
              پلاک
            </span>
            <span className="mt-0.5 block"><PlateChip driver={driver} /></span>
          </div>
          <MetaItem icon={Phone} label="همراه راننده" value={b?.driverMobile || '—'} ltr />
          <MetaItem icon={ArrowLeftRight} label="مسیر" value={`${b?.source?.cityName || '—'} ← ${b?.destination?.cityName || '—'}`} />
          <MetaItem icon={CreditCard} label="کرایه (ریال)" value={formatMoney(b?.rent) || '—'} ltr />
          <MetaItem icon={Package} label="کالا" value={`${b?.loadList?.length ?? 0} قلم · ${totalWeight(b?.loadList)} kg`} />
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

            <button type="button" onClick={() => onSend(driver)} disabled={sendDisabled}
              title={sendDisabled ? 'در این وضعیت امکان ارسال نیست' : 'بازبینی و ارسال تکی بارنامه'}
              className="cursor-pointer rounded-lg border border-cyan-200 bg-cyan-50 p-2 text-cyan-600 transition-all hover:-translate-y-0.5 hover:bg-cyan-100 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300">
              <Send className="h-4 w-4" />
            </button>

            <button type="button" onClick={() => onEdit(driver)} title="ویرایش در تب جدید" aria-label="ویرایش راننده"
              className="cursor-pointer rounded-lg border border-blue-200 bg-blue-50 p-2 text-blue-600 transition-all hover:-translate-y-0.5 hover:bg-blue-100 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-300">
              <Pencil className="h-4 w-4" />
            </button>

            <button type="button" onClick={() => onDelete(driver)} title="حذف راننده" aria-label="حذف راننده"
              className="cursor-pointer rounded-lg border border-rose-200 bg-rose-50 p-2 text-rose-600 transition-all hover:-translate-y-0.5 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {driver.botStatus === 'awaiting_otp' && (
        <div className="flex flex-wrap items-center gap-2 border-t border-teal-200/60 bg-teal-50/70 px-4 py-2 dark:border-teal-500/20 dark:bg-teal-500/5">
          <Hash className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          <span className="text-[11px] text-teal-700 dark:text-teal-300">شناسه سند:</span>
          <span dir="ltr" className="font-mono text-xs font-bold text-teal-800 dark:text-teal-200">{driver.documentId || '—'}</span>
          {driver.documentId && (
            <button type="button" onClick={() => copyValue(driver.documentId!)} aria-label="کپی شناسه سند"
              className="cursor-pointer rounded p-1 text-teal-600 hover:bg-teal-100 dark:text-teal-400 dark:hover:bg-teal-500/10">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          )}
          <span className="mr-auto flex items-center gap-1.5 text-[10px] text-teal-700 dark:text-teal-300">
            اعتبار کد پیامکی:
            <TimeLeft iso={driver.otpExpiresAt} className="font-bold" />
          </span>
        </div>
      )}


            {driver.botStatus === 'locked' && lockActive && (
        <div className="flex items-center gap-2 border-t border-amber-200/60 bg-amber-50/70 px-4 py-2 text-[11px] text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/5 dark:text-amber-300">
          حساب توسط سامانه قفل است —
          <TimeLeft iso={driver.lockedUntil} className="font-bold" />
          <span className="mr-auto text-[10px] opacity-80">پس از پایان، ارسال آزاد می‌شود</span>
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
            <Copy className="h-3.5 w-3.5" />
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
        <div className="drv-fade drv-scroll max-h-96 overflow-y-auto border-t border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-950/40">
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

          <div className="mt-2.5 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            <DetailBlock title="کد ملی راننده در بارنامه"><p dir="ltr" className="text-right font-mono">{b?.driverNationalCode}</p></DetailBlock>
            <DetailBlock title="شناسه کامیون"><p dir="ltr" className="text-right font-mono">{b?.truckId}</p></DetailBlock>
            <DetailBlock title="پیش‌کرایه / پس‌کرایه">
              <p dir="ltr" className="text-right font-mono">{formatMoney(b?.preRent) || '0'} / {formatMoney(b?.postRent) || '0'}</p>
            </DetailBlock>
            <DetailBlock title="ارزش بار (ریال)"><p dir="ltr" className="text-right font-mono">{formatMoney(b?.value) || '—'}</p></DetailBlock>
          </div>

          <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 dark:border-white/5">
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
                  <tr key={i} className="border-t border-slate-100 dark:border-white/5">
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
    </article>
  );
}