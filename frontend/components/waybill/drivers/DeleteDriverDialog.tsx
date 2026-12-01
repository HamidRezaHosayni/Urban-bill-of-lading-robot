'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle, Loader2, Trash2, X } from 'lucide-react';
import type { Driver } from '../types';
import { driverFullName, faDate, formatMoney, plateParts } from '../utils';
import DriverStatusBadge from './DriverStatusBadge';

export default function DeleteDriverDialog({
  driver, deleting, onCancel, onConfirm,
}: {
  driver: Driver | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!driver) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) onCancel();
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    cancelRef.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [driver, deleting, onCancel]);

  if (!driver) return null;

  const b = driver.barnameData;
  const plate = plateParts(b);

  const rows: { label: string; value: string; ltr?: boolean }[] = [
    { label: 'نام و نام خانوادگی', value: driverFullName(driver) },
    { label: 'کد ملی', value: driver.nationalCode, ltr: true },
    { label: 'شماره همراه', value: b?.driverMobile || '—', ltr: true },
    { label: 'پلاک خودرو', value: `${plate.left} ${plate.letter} ${plate.right} — ${plate.iran}`, ltr: true },
    { label: 'مسیر', value: `${b?.source?.cityName || '—'} ← ${b?.destination?.cityName || '—'}` },
    { label: 'کرایه (ریال)', value: formatMoney(b?.rent) || '—', ltr: true },
    { label: 'تاریخ ثبت', value: faDate(driver.createdAt) },
  ];

  return (
    <div
      className="drv-fade fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget && !deleting) onCancel(); }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-driver-title"
    >
      <div className="drv-pop drv-scroll max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-rose-200 border-b-4 border-b-rose-300 bg-white shadow-2xl dark:border-rose-500/30 dark:border-b-rose-950 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 dark:border-white/5">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-lg shadow-rose-500/30">
              <AlertTriangle className="h-5 w-5" />
            </span>
            <div>
              <h3 id="delete-driver-title" className="text-base font-bold text-slate-900 dark:text-white">حذف راننده</h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">آیا از حذف این راننده اطمینان دارید؟</p>
            </div>
          </div>
          <button type="button" onClick={onCancel} disabled={deleting} aria-label="بستن"
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 dark:hover:bg-slate-800 dark:hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-3 p-4">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 dark:border-white/10 dark:bg-slate-950/60">
            <span className="text-xs text-slate-500 dark:text-slate-400">وضعیت فعلی بارنامه</span>
            <DriverStatusBadge status={driver.botStatus} />
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-white/10">
            {rows.map((row, i) => (
              <div key={row.label}
                className={`flex items-center justify-between gap-3 px-3 py-2 text-xs ${i % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50/70 dark:bg-slate-950/40'}`}>
                <span className="text-slate-500 dark:text-slate-400">{row.label}</span>
                <span dir={row.ltr ? 'ltr' : undefined}
                  className={`font-semibold text-slate-900 dark:text-white ${row.ltr ? 'font-mono tabular-nums' : ''}`}>
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {driver.trackingCode && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
              این راننده دارای کد رهگیری <span className="font-mono font-bold">{driver.trackingCode}</span> است.
              با حذف راننده، رکورد از پنل شما حذف می‌شود ولی بارنامه ثبت‌شده در سامانه مرکزی باقی می‌ماند.
            </div>
          )}

          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-[11px] leading-5 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            این عملیات قابل بازگشت نیست؛ تمام اطلاعات بارنامه، مختصات نقشه و لیست کالاهای این راننده حذف خواهد شد.
          </div>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-100 p-4 dark:border-white/5">
          <button ref={cancelRef} type="button" onClick={onCancel} disabled={deleting}
            className="cursor-pointer rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            انصراف
          </button>
          <button type="button" onClick={onConfirm} disabled={deleting}
            className="flex cursor-pointer items-center gap-2 rounded-lg border-t border-rose-300/60 border-b-4 border-b-rose-800 bg-gradient-to-b from-rose-500 to-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_20px_-6px_rgba(225,29,72,0.6)] transition-all hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-60 dark:border-b-rose-950">
            {deleting ? (<><Loader2 className="h-4 w-4 animate-spin" />در حال حذف...</>) : (<><Trash2 className="h-4 w-4" />بله، حذف کن</>)}
          </button>
        </div>
      </div>
    </div>
  );
}