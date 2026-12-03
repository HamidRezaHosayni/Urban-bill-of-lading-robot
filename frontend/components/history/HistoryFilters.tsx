'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, RotateCcw, Search } from 'lucide-react';
import type { HistoryFilters as Filters } from './types';

function Field({ label, value, onChange, placeholder, dir = 'rtl' }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; dir?: 'rtl' | 'ltr';
}) {
  return (
    <div>
      <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">{label}</label>
      <input
        type="text" value={value} dir={dir} placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none transition-colors focus:border-blue-500 dark:border-white/10 dark:bg-slate-950 dark:text-white"
      />
    </div>
  );
}

export default function HistoryFilters({
  filters, onPatch, onSearch, onReset, loading, showParties = true,
}: {
  filters: Filters;
  onPatch: (p: Partial<Filters>) => void;
  onSearch: () => void;
  onReset: () => void;
  loading: boolean;
  showParties?: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
      <button type="button" onClick={() => setOpen((v) => !v)}
        className="flex w-full cursor-pointer items-center justify-between px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
        <span className="flex items-center gap-2">
          <Search className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <span className="text-sm font-bold text-slate-900 dark:text-white">جستجو در اسناد</span>
        </span>
        {open ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {open && (
        <div className="drv-fade space-y-3 border-t border-slate-100 p-4 dark:border-white/5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="از تاریخ" value={filters.fromDate} dir="ltr" placeholder="1405/01/01"
              onChange={(v) => onPatch({ fromDate: v })} />
            <Field label="تا تاریخ" value={filters.toDate} dir="ltr" placeholder="1405/12/29"
              onChange={(v) => onPatch({ toDate: v })} />
            <Field label="کد رهگیری" value={filters.docNo} dir="ltr"
              onChange={(v) => onPatch({ docNo: v })} />
            {showParties && (
              <Field label="فرستنده" value={filters.senderName}
                onChange={(v) => onPatch({ senderName: v })} />
            )}
            {showParties && (
              <>
                <Field label="گیرنده" value={filters.reciverName}
                  onChange={(v) => onPatch({ reciverName: v })} />
                <Field label="مبدأ بارگیری" value={filters.sourceAddress}
                  onChange={(v) => onPatch({ sourceAddress: v })} />
                <Field label="مقصد تخلیه" value={filters.destAddress}
                  onChange={(v) => onPatch({ destAddress: v })} />
              </>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-white/5">
            <button type="button" onClick={onReset}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300">
              <RotateCcw className="h-3.5 w-3.5" />
              پاک کردن
            </button>
            <button type="button" onClick={onSearch} disabled={loading}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border-t border-blue-300/60 border-b-4 border-b-blue-800 bg-gradient-to-b from-blue-500 to-blue-600 px-4 py-2 text-xs font-bold text-white shadow-md disabled:opacity-60 dark:border-b-blue-950">
              <Search className="h-3.5 w-3.5" />
              جستجو
            </button>
          </div>
        </div>
      )}
    </div>
  );
}