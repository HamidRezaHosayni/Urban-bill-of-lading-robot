'use client';

import { useState } from 'react';
import {
  ChevronDown, ChevronLeft, ChevronRight, Copy, FileText,
  MapPin, Package, ShieldCheck, Truck, User,
} from 'lucide-react';
import { toast } from 'sonner';
import type { HistoryResponse, HistoryRow, HistoryTab } from './types';
import { cn } from '@/components/waybill/utils';

function StatusChip({ row }: { row: HistoryRow }) {
  const tone = row.isCancelled
    ? 'bg-rose-500/12 text-rose-700 border-rose-300/70 dark:text-rose-300 dark:border-rose-500/30'
    : row.status === 3
      ? 'bg-emerald-500/12 text-emerald-700 border-emerald-300/70 dark:text-emerald-300 dark:border-emerald-500/30'
      : 'bg-amber-500/12 text-amber-700 border-amber-300/70 dark:text-amber-300 dark:border-amber-500/30';
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', tone)}>
      {row.statusLabel}
    </span>
  );
}

function DetailBlock({ title, icon: Icon, children }: {
  title: string; icon: typeof User; children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 dark:border-white/5 dark:bg-slate-900/60">
      <h4 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-blue-600 dark:text-blue-400">
        <Icon className="h-3.5 w-3.5" />{title}
      </h4>
      <div className="space-y-1 text-[11px] leading-5 text-slate-600 dark:text-slate-300">{children}</div>
    </div>
  );
}

function RowDetail({ row }: { row: HistoryRow }) {
  const copy = async (v: string) => {
    try { await navigator.clipboard.writeText(v); toast.success('کپی شد.'); }
    catch { toast.error('کپی ممکن نشد.'); }
  };

  return (
    <div className="drv-fade drv-scroll max-h-[26rem] space-y-2.5 overflow-y-auto border-t border-slate-100 bg-slate-50/70 p-3 dark:border-white/5 dark:bg-slate-950/40">
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-4">
        <DetailBlock title="فرستنده" icon={User}>
          <p className="font-semibold text-slate-800 dark:text-slate-100">{row.senderName || '—'}</p>
        </DetailBlock>
        <DetailBlock title="گیرنده" icon={User}>
          <p className="font-semibold text-slate-800 dark:text-slate-100">{row.receiverName || '—'}</p>
        </DetailBlock>
        <DetailBlock title="راننده" icon={User}>
          <p className="font-semibold text-slate-800 dark:text-slate-100">{row.driverName || '—'}</p>
          {row.driverNationalCode && (
            <p dir="ltr" className="text-right font-mono">{row.driverNationalCode}</p>
          )}
        </DetailBlock>
        <DetailBlock title="خودرو" icon={Truck}>
          <p dir="ltr" className="text-right font-mono font-bold">{row.plate || '—'}</p>
        </DetailBlock>
      </div>

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <DetailBlock title="مبدأ بارگیری" icon={MapPin}>
          <p>{row.origin.full || '—'}</p>
        </DetailBlock>
        <DetailBlock title="مقصد تخلیه" icon={MapPin}>
          <p>{row.destination.full || '—'}</p>
        </DetailBlock>
      </div>

      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <DetailBlock title="ارزش بار (ریال)" icon={Package}>
          <p dir="ltr" className="text-right font-mono font-bold">{row.value}</p>
        </DetailBlock>
        <DetailBlock title="مبلغ بیمه (ریال)" icon={ShieldCheck}>
          <p dir="ltr" className="text-right font-mono font-bold">{row.insuranceValue}</p>
        </DetailBlock>
        <DetailBlock title="تاریخ و زمان" icon={FileText}>
          <p className="font-bold">{row.date || '—'}</p>
          <p dir="ltr" className="text-right font-mono">{row.time || '—'}</p>
        </DetailBlock>
        <DetailBlock title="کد رهگیری" icon={FileText}>
          {row.trackingCode ? (
            <span className="flex items-center gap-1.5">
              <span dir="ltr" className="font-mono font-bold">{row.trackingCode}</span>
              <button type="button" onClick={() => copy(row.trackingCode)} aria-label="کپی"
                className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-emerald-600">
                <Copy className="h-3 w-3" />
              </button>
            </span>
          ) : <p>—</p>}
          <StatusChip row={row} />
        </DetailBlock>
      </div>

      {(row.canCancel || row.canIssue) && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          {row.canCancel && 'این سند امروز صادر شده و در سامانه مرکزی قابل ابطال است. '}
          {row.canIssue && 'این پیش‌نویس در سامانه مرکزی قابل صدور است. '}
          برای انجام این عملیات به سامانه مرکزی مراجعه کنید.
        </div>
      )}
    </div>
  );
}

export default function HistoryTable({
  data, loading, tab, page, pageSize, onPage, onPageSize,
}: {
  data: HistoryResponse | null;
  loading: boolean;
  tab: HistoryTab;
  page: number;
  pageSize: number;
  onPage: (p: number) => void;
  onPageSize: (s: number) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const rows = data?.data ?? [];
  const total = data?.recordsFiltered ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);

  const isDraft = tab === 'draft';
  const isDaily = tab === 'daily';

  if (!loading && rows.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 py-14 text-center dark:border-white/10 dark:bg-slate-950/40">
        <FileText className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
        <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">سندی یافت نشد</p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          این راننده در این بخش سابقه‌ای ندارد یا فیلترها نتیجه‌ای ندارند.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
      <div className="drv-scroll overflow-x-auto">
        <table className="w-full min-w-[900px] text-right text-xs">
          <thead className="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            <tr>
              <th className="w-10 px-2 py-2.5 font-bold">#</th>
              <th className="px-3 py-2.5 font-bold">تاریخ</th>
              {!isDraft && <th className="px-3 py-2.5 font-bold">زمان</th>}
              {isDaily ? (
                <th className="px-3 py-2.5 font-bold">کد ملی راننده</th>
              ) : (
                <>
                  <th className="px-3 py-2.5 font-bold">فرستنده</th>
                  <th className="px-3 py-2.5 font-bold">گیرنده</th>
                  <th className="px-3 py-2.5 font-bold">راننده</th>
                </>
              )}
              <th className="px-3 py-2.5 font-bold">خودرو</th>
              {!isDraft && !isDaily && <th className="px-3 py-2.5 font-bold">ارزش بار</th>}
              {!isDraft && !isDaily && <th className="px-3 py-2.5 font-bold">بیمه</th>}
              {!isDaily && <th className="px-3 py-2.5 font-bold">مبدأ</th>}
              {!isDaily && <th className="px-3 py-2.5 font-bold">مقصد</th>}
              {!isDraft && <th className="px-3 py-2.5 text-center font-bold">کد رهگیری</th>}
              <th className="px-3 py-2.5 text-center font-bold">وضعیت</th>
              <th className="w-12 px-2 py-2.5" />
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900">
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-t border-slate-100 dark:border-white/5">
                    {Array.from({ length: 12 }).map((_, j) => (
                      <td key={j} className="px-3 py-3">
                        <div className="drv-skeleton h-3.5 rounded bg-slate-100 dark:bg-slate-800" />
                      </td>
                    ))}
                  </tr>
                ))
              : rows.map((row, i) => {
                  const key = row.id ?? `${i}`;
                  const isOpen = expanded === key;
                  return (
                    <>
                      <tr key={key}
                        className={cn(
                          'drv-row-in border-t border-slate-100 transition-colors dark:border-white/5',
                          row.isCancelled
                            ? 'bg-rose-50/60 dark:bg-rose-500/5'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        )}
                        style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
                        <td className="px-2 py-2.5 tabular-nums text-slate-400">{from + i}</td>
                        <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">{row.date || '—'}</td>
                        {!isDraft && (
                          <td dir="ltr" className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                            {row.time || '—'}
                          </td>
                        )}
                        {isDaily ? (
                          <td dir="ltr" className="px-3 py-2.5 text-right font-mono text-slate-700 dark:text-slate-200">
                            {row.driverNationalCode || '—'}
                          </td>
                        ) : (
                          <>
                            <td className="max-w-[130px] truncate px-3 py-2.5 text-slate-700 dark:text-slate-200" title={row.senderName}>
                              {row.senderName || '—'}
                            </td>
                            <td className="max-w-[130px] truncate px-3 py-2.5 text-slate-700 dark:text-slate-200" title={row.receiverName}>
                              {row.receiverName || '—'}
                            </td>
                            <td className="max-w-[130px] truncate px-3 py-2.5 text-slate-700 dark:text-slate-200" title={row.driverName}>
                              {row.driverName || '—'}
                            </td>
                          </>
                        )}
                        <td dir="ltr" className="px-3 py-2.5 text-right font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100">
                          {row.plate || '—'}
                        </td>
                        {!isDraft && !isDaily && (
                          <td dir="ltr" className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {row.value}
                          </td>
                        )}
                        {!isDraft && !isDaily && (
                          <td dir="ltr" className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {row.insuranceValue}
                          </td>
                        )}
                        {!isDaily && (
                          <td className="max-w-[120px] truncate px-3 py-2.5 text-slate-600 dark:text-slate-300" title={row.origin.full}>
                            {row.origin.city || row.origin.address || '—'}
                          </td>
                        )}
                        {!isDaily && (
                          <td className="max-w-[120px] truncate px-3 py-2.5 text-slate-600 dark:text-slate-300" title={row.destination.full}>
                            {row.destination.city || row.destination.address || '—'}
                          </td>
                        )}
                        {!isDraft && (
                          <td className="px-3 py-2.5 text-center">
                            {row.trackingCode ? (
                              <span dir="ltr" className="rounded-md bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                {row.trackingCode}
                              </span>
                            ) : <span className="text-slate-400">—</span>}
                          </td>
                        )}
                        <td className="px-3 py-2.5 text-center"><StatusChip row={row} /></td>
                        <td className="px-2 py-2.5 text-center">
                          <button type="button" onClick={() => setExpanded(isOpen ? null : key)}
                            aria-label="جزئیات سند" title="جزئیات کامل"
                            className="cursor-pointer rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-500 transition-colors hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400">
                            <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', isOpen && 'rotate-180')} />
                          </button>
                        </td>
                      </tr>
                      {isOpen && (
                        <tr key={`${key}-detail`}>
                          <td colSpan={14} className="p-0"><RowDetail row={row} /></td>
                        </tr>
                      )}
                    </>
                  );
                })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row dark:border-white/5">
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          نمایش <b className="tabular-nums text-slate-700 dark:text-slate-200">{from}</b> تا{' '}
          <b className="tabular-nums text-slate-700 dark:text-slate-200">{to}</b> از{' '}
          <b className="tabular-nums text-slate-700 dark:text-slate-200">{total}</b> سند
        </span>

        <div className="flex items-center gap-2">
          <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-slate-950 dark:text-white">
            {[10, 25, 50, 100].map((n) => <option key={n} value={n}>{n} در صفحه</option>)}
          </select>
          <button type="button" onClick={() => onPage(page - 1)} disabled={page <= 1 || loading}
            aria-label="صفحه قبل"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-blue-400 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
            <ChevronRight className="h-4 w-4" />
          </button>
          <span className="px-1 text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">{page} / {pages}</span>
          <button type="button" onClick={() => onPage(page + 1)} disabled={page >= pages || loading}
            aria-label="صفحه بعد"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:border-blue-400 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}