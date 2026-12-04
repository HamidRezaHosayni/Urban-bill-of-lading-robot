'use client';

import { ArrowUpDown, Filter, RotateCcw, Search, X } from 'lucide-react';
import type { DriverFilters as Filters } from './useDrivers';
import type { SortKey } from '../types';
import { cn } from '../utils';

const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'جدیدترین' },
  { value: 'oldest', label: 'قدیمی‌ترین' },
  { value: 'name', label: 'نام خانوادگی' },
  { value: 'nationalCode', label: 'کد ملی' },
];

const SEND_SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'newest', label: 'جدیدترین' },
  { value: 'oldest', label: 'قدیمی‌ترین' },
];

export default function DriverFilters({
  filters,
  cities,
  total,
  isFiltered,
  onPatch,
  onReset,
  mode = 'manage',
}: {
  filters: Filters;
  cities: string[];
  total: number;
  isFiltered: boolean;
  onPatch: (patch: Partial<Filters>) => void;
  onReset: () => void;
  mode?: 'manage' | 'send';
}) {
  const selectClass =
    'cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 outline-none transition-colors focus:border-blue-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200';

  const sortOptions = mode === 'send' ? SEND_SORT_OPTIONS : SORT_OPTIONS;

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3 dark:border-white/10 dark:bg-slate-950/50">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={filters.search}
            onChange={(e) => onPatch({ search: e.target.value })}
            placeholder={
              mode === 'send'
                ? 'جستجو: نام، کد ملی، موبایل...'
                : 'جستجو: نام، کد ملی، موبایل، پلاک، شهر یا کد رهگیری...'
            }
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-9 pl-9 text-sm text-slate-900 shadow-inner outline-none transition-all placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/10 dark:bg-slate-950/70 dark:text-white dark:placeholder:text-slate-500"
          />
          {filters.search && (
            <button
              type="button"
              onClick={() => onPatch({ search: '' })}
              aria-label="پاک کردن جستجو"
              className="absolute left-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:text-rose-500"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'manage' && cities.length > 0 && (
            <div className="flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-slate-400" />
              <select
                value={filters.city}
                onChange={(e) => onPatch({ city: e.target.value })}
                className={selectClass}
                aria-label="فیلتر شهر"
              >
                <option value="all">همه شهرها</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
            <select
              value={filters.sort}
              onChange={(e) => onPatch({ sort: e.target.value as SortKey })}
              className={selectClass}
              aria-label="مرتب‌سازی"
            >
              {sortOptions.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          <select
            value={filters.limit}
            onChange={(e) => onPatch({ limit: Number(e.target.value) })}
            className={selectClass}
            aria-label="تعداد در صفحه"
          >
            {[8, 16, 32, 50].map((n) => (
              <option key={n} value={n}>
                {n} ردیف
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onReset}
            disabled={!isFiltered}
            className={cn(
              'flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors',
              isFiltered
                ? 'cursor-pointer border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300'
                : 'cursor-not-allowed border-slate-200 text-slate-400 dark:border-white/10'
            )}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            حذف فیلترها
          </button>
        </div>
      </div>

      <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="font-bold tabular-nums text-blue-600 dark:text-blue-400">
          {total}
        </span>{' '}
        راننده مطابق فیلترهای فعلی یافت شد.
      </p>
    </div>
  );
}