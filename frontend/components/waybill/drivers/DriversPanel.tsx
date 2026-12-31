'use client';

import { useState } from 'react';
import {
  ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Inbox, RefreshCw, SearchX, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { Driver } from '../types';
import { cn, driverFullName } from '../utils';
import { useDrivers } from './useDrivers';
import { useDriverGroups } from '../submission/useDriverGroups';
import { useSubmissionQueue } from '../submission/useSubmissionQueue';
import AutoSubmitPanel from '../submission/AutoSubmitPanel';
import DriverStatsBar from './DriverStatsBar';
import DriverFilters from './DriverFilters';
import DriverRow from './DriverRow';
import DeleteDriverDialog from './DeleteDriverDialog';
import './drivers.css';

function RowSkeleton() {
  return (
    <div className="drv-skeleton rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-4 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/70">
      <div className="flex items-center gap-3">
        <div className="h-11 w-11 rounded-xl bg-slate-200 dark:bg-slate-800" />
        <div className="flex-1 space-y-2">
          <div className="h-3 w-40 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-2.5 w-24 rounded bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="hidden h-7 w-28 rounded bg-slate-200 sm:block dark:bg-slate-800" />
        <div className="h-8 w-28 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>
    </div>
  );
}

export default function DriversPanel({
  refreshKey, onEdit, onDeleted, onOpenCreate, onSend, onQueueProgress,
}: {
  refreshKey: number;
  onEdit: (driver: Driver) => void;
  onDeleted: (driverId: string) => void;
  onOpenCreate: () => void;
  onSend: (driver: Driver) => void;
  onQueueProgress: () => void;
}) {
  const [isOpen, setIsOpen] = useState(true);
  const [pendingDelete, setPendingDelete] = useState<Driver | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { queue, busy, start, stop } = useSubmissionQueue(onQueueProgress);
  const { groups } = useDriverGroups(refreshKey);
  const {
    items, total, pages, loading, error, stats, cities, filters, isFiltered,
    patchFilters, resetFilters, reload, reloadMeta,
  } = useDrivers(refreshKey, Boolean(queue?.running));

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([reload(), reloadMeta()]);
    setRefreshing(false);
    toast.success('لیست رانندگان به‌روزرسانی شد.');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/driver/${pendingDelete._id}`);
      toast.success(`راننده «${driverFullName(pendingDelete)}» حذف شد.`);
      onDeleted(pendingDelete._id);
      setPendingDelete(null);
      await Promise.all([reload(), reloadMeta()]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'حذف راننده ممکن نشد.');
    } finally {
      setDeleting(false);
    }
  };

  const from = total === 0 ? 0 : (filters.page - 1) * filters.limit + 1;
  const to = Math.min(filters.page * filters.limit, total);
  const pageNumbers = Array.from({ length: pages }, (_, i) => i + 1)
    .filter((p) => p === 1 || p === pages || Math.abs(p - filters.page) <= 1);

  return (
    <>
      <AutoSubmitPanel queue={queue} stats={stats} busy={busy} groups={groups} onStart={start} onStop={stop} />

      <div id="drivers-panel" className="drv-panel-bg overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
        <div className="flex items-center justify-between gap-3 px-4 py-3.5">
          <button type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen}
            className="flex flex-1 cursor-pointer items-center gap-3 text-right">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white shadow-lg shadow-blue-500/25">
              <Users className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                رانندگان من
                <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-xs font-medium tabular-nums text-blue-700 dark:text-blue-300">{stats.total}</span>
              </span>
              <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                {isOpen ? 'برای بستن لیست کلیک کنید' : 'مشاهده، فیلتر، ارسال، ویرایش و حذف رانندگان'}
              </span>
            </span>
            {isOpen ? <ChevronUp className="mr-auto h-5 w-5 shrink-0 text-slate-400" /> : <ChevronDown className="mr-auto h-5 w-5 shrink-0 text-slate-400" />}
          </button>

          <button type="button" onClick={handleRefresh} disabled={refreshing || loading} title="به‌روزرسانی" aria-label="به‌روزرسانی لیست"
            className="shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-slate-50 p-2 text-slate-500 transition-colors hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-400 dark:hover:text-blue-300">
            <RefreshCw className={cn('h-4 w-4', (refreshing || loading) && 'animate-spin')} />
          </button>
        </div>

        {isOpen && (
          <div className="drv-fade space-y-3 border-t border-slate-100 p-4 dark:border-white/5">
            <DriverStatsBar stats={stats} active={filters.status} onSelect={(status) => patchFilters({ status })} />
            <DriverFilters filters={filters} cities={cities} total={total} isFiltered={isFiltered} onPatch={patchFilters} onReset={resetFilters} />

            {error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
                <p className="text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>
                <button type="button" onClick={reload}
                  className="mt-3 cursor-pointer rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700">تلاش مجدد</button>
              </div>
            ) : loading ? (
              <div className="space-y-2.5">{Array.from({ length: 4 }).map((_, i) => <RowSkeleton key={i} />)}</div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 p-10 text-center dark:border-white/10 dark:bg-slate-950/40">
                {isFiltered ? (
                  <>
                    <SearchX className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
                    <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">راننده‌ای با این فیلترها یافت نشد</p>
                    <button type="button" onClick={resetFilters}
                      className="mt-4 cursor-pointer rounded-lg bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700">حذف همه فیلترها</button>
                  </>
                ) : (
                  <>
                    <Inbox className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
                    <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">هنوز راننده‌ای ثبت نکرده‌اید</p>
                    <button type="button" onClick={onOpenCreate}
                      className="mt-4 cursor-pointer rounded-lg bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md transition-all hover:-translate-y-0.5">
                      باز کردن فرم ثبت راننده
                    </button>
                  </>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-2.5">
                  {items.map((driver, index) => (
                    <DriverRow key={driver._id} driver={driver} index={index}
                      onEdit={onEdit} onDelete={setPendingDelete} onSend={onSend} />
                  ))}
                </div>

                <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2.5 sm:flex-row dark:border-white/10 dark:bg-slate-950/50">
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    نمایش <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">{from}</span> تا{' '}
                    <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">{to}</span> از{' '}
                    <span className="font-bold tabular-nums text-slate-700 dark:text-slate-200">{total}</span> راننده
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => patchFilters({ page: filters.page - 1 })} disabled={filters.page <= 1} aria-label="صفحه قبل"
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
                      <ChevronRight className="h-4 w-4" />
                    </button>

                    {pageNumbers.map((p, i) => (
                      <span key={p} className="flex items-center gap-1.5">
                        {i > 0 && p - pageNumbers[i - 1] > 1 && <span className="text-xs text-slate-400">…</span>}
                        <button type="button" onClick={() => patchFilters({ page: p })}
                          className={cn('min-w-8 cursor-pointer rounded-lg border px-2 py-1 text-xs font-bold tabular-nums transition-colors',
                            p === filters.page ? 'border-blue-500 bg-blue-600 text-white'
                              : 'border-slate-200 bg-white text-slate-600 hover:border-blue-400 hover:text-blue-600 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300')}>
                          {p}
                        </button>
                      </span>
                    ))}

                    <button type="button" onClick={() => patchFilters({ page: filters.page + 1 })} disabled={filters.page >= pages} aria-label="صفحه بعد"
                      className="cursor-pointer rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:border-blue-400 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/10 dark:bg-slate-900 dark:text-slate-300">
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      <DeleteDriverDialog driver={pendingDelete} deleting={deleting}
        onCancel={() => setPendingDelete(null)} onConfirm={handleConfirmDelete} />
    </>
  );
}