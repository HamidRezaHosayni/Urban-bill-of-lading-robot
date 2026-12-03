'use client';

import { RefreshCw, Truck, X } from 'lucide-react';
import type { HistoryDriver } from './types';
import { HISTORY_TABS } from './types';
import { useDriverHistory } from './useDriverHistory';
import HistoryFilters from './HistoryFilters';
import HistoryTable from './HistoryTable';
import { cn } from '@/components/waybill/utils';

export default function DriverHistoryTab({
  driver, onClose,
}: { driver: HistoryDriver; onClose: () => void }) {
  const {
    tab, changeTab, filters, patchFilters, search, reset,
    page, setPage, pageSize, changePageSize,
    data, loading, error, refresh,
  } = useDriverHistory(driver._id);

  const fullName = `${driver.firstName} ${driver.lastName}`.trim() || 'راننده بدون نام';

  return (
    <div className="space-y-4">
      {/* هدر راننده */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-200 border-b-4 border-b-blue-300 bg-gradient-to-l from-blue-50 to-white p-4 dark:border-blue-500/25 dark:border-b-blue-950 dark:from-blue-950/30 dark:to-slate-900/80">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{fullName}</h2>
            <p dir="ltr" className="mt-0.5 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
              {driver.nationalCode}
              {driver.mobile && <span className="mr-3">{driver.mobile}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={refresh} disabled={loading}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:text-blue-600 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300">
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            به‌روزرسانی
          </button>
          <button type="button" onClick={onClose} aria-label="بستن تب"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-rose-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* تب‌های نوع سند */}
      <div className="drv-scroll flex gap-2 overflow-x-auto border-b border-slate-200 dark:border-white/10">
        {HISTORY_TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => changeTab(t.key)}
            className={cn(
              'shrink-0 cursor-pointer whitespace-nowrap rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
              tab === t.key
                ? 'border-cyan-500 bg-cyan-500/5 text-cyan-600 dark:text-cyan-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
            )}>
            {t.label}
          </button>
        ))}
      </div>

      <HistoryFilters
        filters={filters}
        onPatch={patchFilters}
        onSearch={search}
        onReset={reset}
        loading={loading}
        showParties={tab !== 'daily'}
      />

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs leading-6 text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          {error}
        </div>
      )}

      <HistoryTable
        data={data} loading={loading} tab={tab}
        page={page} pageSize={pageSize}
        onPage={setPage} onPageSize={changePageSize}
      />
    </div>
  );
}