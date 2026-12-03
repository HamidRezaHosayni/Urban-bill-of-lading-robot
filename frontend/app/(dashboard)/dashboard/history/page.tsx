'use client';

import { useCallback, useEffect, useState } from 'react';
import { History, Loader2, Search, Truck, Users, X } from 'lucide-react';
import { api } from '@/services/api';
import type { HistoryDriver } from '@/components/history/types';
import DriverHistoryTab from '@/components/history/DriverHistoryTab';
import { cn } from '@/components/waybill/utils';
import '@/components/waybill/drivers/drivers.css';

interface OpenTab { id: string; driver: HistoryDriver }

export default function HistoryPage() {
  const [drivers, setDrivers] = useState<HistoryDriver[]>([]);
  const [loadingDrivers, setLoadingDrivers] = useState(true);
  const [search, setSearch] = useState('');
  const [tabs, setTabs] = useState<OpenTab[]>([]);
  const [active, setActive] = useState<string>('list');

  const loadDrivers = useCallback(async (term: string) => {
    setLoadingDrivers(true);
    try {
      const res = await api.get('/history/drivers', { params: { search: term } });
      setDrivers(res.data.drivers ?? []);
    } catch {
      setDrivers([]);
    } finally {
      setLoadingDrivers(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => loadDrivers(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search, loadDrivers]);

  const openDriver = (driver: HistoryDriver) => {
    setTabs((prev) => prev.some((t) => t.id === driver._id)
      ? prev
      : [...prev, { id: driver._id, driver }]);
    setActive(driver._id);
  };

  const closeTab = (id: string) => {
    setTabs((prev) => prev.filter((t) => t.id !== id));
    setActive((cur) => (cur === id ? 'list' : cur));
  };

  const activeTab = tabs.find((t) => t.id === active);

  return (
    <div className="space-y-5">
      {/* هدر صفحه */}
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
          <History className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">تاریخچه اسناد حمل</h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            روی هر راننده کلیک کنید تا اسناد حمل او در تب جدید باز شود.
          </p>
        </div>
      </div>

      {/* نوار تب‌ها */}
      <div className="drv-scroll flex gap-2 overflow-x-auto border-b border-slate-200 pb-px dark:border-white/10">
        <button type="button" onClick={() => setActive('list')}
          className={cn(
            'flex shrink-0 cursor-pointer items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
            active === 'list'
              ? 'border-blue-500 bg-blue-500/5 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
          )}>
          <Users className="h-4 w-4" />
          رانندگان من
        </button>

        {tabs.map((t) => {
          const name = `${t.driver.firstName} ${t.driver.lastName}`.trim() || t.driver.nationalCode;
          return (
            <div key={t.id}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                active === t.id
                  ? 'border-cyan-500 bg-cyan-500/5 text-cyan-600 dark:text-cyan-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100'
              )}>
              <button type="button" onClick={() => setActive(t.id)}
                className="flex cursor-pointer items-center gap-2">
                <Truck className="h-4 w-4" />
                <span className="whitespace-nowrap">{name}</span>
              </button>
              <button type="button" onClick={() => closeTab(t.id)} aria-label="بستن تب"
                className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-500">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* لیست رانندگان */}
      {active === 'list' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجوی نام، کد ملی یا موبایل راننده…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-9 pl-3 text-sm text-slate-900 shadow-inner outline-none focus:border-blue-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-white" />
          </div>

          {loadingDrivers ? (
            <div className="flex justify-center py-14">
              <Loader2 className="h-7 w-7 animate-spin text-blue-500" />
            </div>
          ) : drivers.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 py-14 text-center dark:border-white/10 dark:bg-slate-950/40">
              <Users className="mx-auto h-12 w-12 text-slate-300 dark:text-slate-700" />
              <p className="mt-3 text-sm font-bold text-slate-700 dark:text-slate-200">راننده‌ای یافت نشد</p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                ابتدا از صفحه «ثبت بارنامه جدید» راننده اضافه کنید.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {drivers.map((d, i) => {
                const name = `${d.firstName} ${d.lastName}`.trim() || 'راننده بدون نام';
                const isOpen = tabs.some((t) => t.id === d._id);
                return (
                  <button key={d._id} type="button" onClick={() => openDriver(d)}
                    className="drv-row-in group flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-3.5 text-right transition-all hover:-translate-y-0.5 hover:border-blue-400 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/70 dark:hover:border-blue-500/40"
                    style={{ animationDelay: `${Math.min(i, 8) * 35}ms` }}>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-md">
                      <Truck className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">{name}</span>
                      <span dir="ltr" className="mt-0.5 block text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        {d.nationalCode}
                      </span>
                      {d.mobile && (
                        <span dir="ltr" className="block text-right font-mono text-[10px] text-slate-400">{d.mobile}</span>
                      )}
                    </span>
                    {isOpen && (
                      <span className="shrink-0 rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-medium text-cyan-700 dark:text-cyan-300">
                        باز
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* تب راننده */}
      {activeTab && (
        <DriverHistoryTab
          key={activeTab.id}
          driver={activeTab.driver}
          onClose={() => closeTab(activeTab.id)}
        />
      )}
    </div>
  );
}