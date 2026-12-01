'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowRight, Loader2, RefreshCw, Search, Send, UserCheck } from 'lucide-react';
import { api } from '@/services/api';
import type { Driver } from '../types';
import { driverFullName } from '../utils';
import DriverForm from '../driver-form/DriverForm';
import { driverToFormValues } from '../driver-form/driverFormSchema';
import DriverStatusBadge from '../drivers/DriverStatusBadge';
import SubmissionStatusCard from './SubmissionStatusCard';

export default function ManualSubmitPanel({
  driverId, onSelectDriver, onSubmitted,
}: {
  driverId: string | null;
  onSelectDriver: (id: string | null) => void;
  onSubmitted: () => void;
}) {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);

  const [options, setOptions] = useState<Driver[]>([]);
  const [search, setSearch] = useState('');
  const [loadingOptions, setLoadingOptions] = useState(false);

  const loadDriver = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/driver/${id}`);
      setDriver(res.data.driver);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'دریافت اطلاعات راننده ممکن نشد.');
      setDriver(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (driverId) loadDriver(driverId);
    else setDriver(null);
  }, [driverId, loadDriver]);

  // پس از ارسال، وضعیت راننده تا رسیدن به نتیجه نهایی polling می‌شود
  useEffect(() => {
    if (!tracking || !driverId) return;
    const timer = setInterval(async () => {
      try {
        const res = await api.get(`/waybill/status/${driverId}`);
        const next: Driver = res.data.driver;
        setDriver(next);
        if (!['queued', 'running'].includes(next.botStatus)) {
          setTracking(false);
          onSubmitted();
        }
      } catch {
        setTracking(false);
      }
    }, 2500);
    return () => clearInterval(timer);
  }, [tracking, driverId, onSubmitted]);

  const loadOptions = useCallback(async (term: string) => {
    setLoadingOptions(true);
    try {
      const res = await api.get('/driver', { params: { search: term, status: 'all', limit: 20, page: 1 } });
      setOptions(res.data.items ?? []);
    } catch {
      setOptions([]);
    } finally {
      setLoadingOptions(false);
    }
  }, []);

  useEffect(() => {
    if (driverId) return;
    const t = setTimeout(() => loadOptions(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search, driverId, loadOptions]);

  if (!driverId) {
    return (
      <div className="space-y-4 rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-5 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 text-white shadow-lg">
            <Send className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">ارسال تکی بارنامه</h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              یک راننده را انتخاب کنید، اطلاعات را بازبینی/ویرایش کنید و سپس به ربات بفرستید.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجوی نام، کد ملی یا موبایل راننده…"
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-9 pl-3 text-sm outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-white" />
        </div>

        {loadingOptions ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-cyan-500" />
          </div>
        ) : options.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">راننده‌ای یافت نشد.</p>
        ) : (
          <div className="drv-scroll max-h-80 space-y-2 overflow-y-auto">
            {options.map((d) => (
              <button key={d._id} type="button" onClick={() => onSelectDriver(d._id)}
                className="flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-right transition-all hover:-translate-y-0.5 hover:border-cyan-400 dark:border-white/10 dark:bg-slate-950/50">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-slate-900 dark:text-white">{driverFullName(d)}</span>
                  <span dir="ltr" className="block text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">{d.nationalCode}</span>
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  <DriverStatusBadge status={d.botStatus} size="sm" />
                  <ArrowRight className="h-4 w-4 rotate-180 text-slate-400" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/80">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="drv-skeleton h-24 rounded-xl bg-slate-100 dark:bg-slate-800/60" />
        ))}
      </div>
    );
  }

  if (error || !driver) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center dark:border-rose-500/30 dark:bg-rose-500/10">
        <AlertTriangle className="mx-auto h-10 w-10 text-rose-500" />
        <p className="mt-3 text-sm font-medium text-rose-700 dark:text-rose-300">{error}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button type="button" onClick={() => loadDriver(driverId)}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-700">
            <RefreshCw className="h-3.5 w-3.5" />
            تلاش مجدد
          </button>
          <button type="button" onClick={() => onSelectDriver(null)}
            className="cursor-pointer rounded-lg bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            انتخاب راننده دیگر
          </button>
        </div>
      </div>
    );
  }

  const busyStatus = ['queued', 'running'].includes(driver.botStatus);
  const locked = driver.botStatus === 'awaiting_otp' || driver.botStatus === 'success' || driver.botStatus === 'blocked';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cyan-200 border-b-4 border-b-cyan-300 bg-gradient-to-l from-cyan-50 to-white p-4 dark:border-cyan-500/25 dark:border-b-cyan-950 dark:from-cyan-950/30 dark:to-slate-900/80">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-teal-600 text-white shadow-lg">
            <UserCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">{driverFullName(driver)}</h2>
            <p dir="ltr" className="mt-0.5 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">{driver.nationalCode}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DriverStatusBadge status={driver.botStatus} />
          <button type="button" onClick={() => onSelectDriver(null)}
            className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-cyan-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300">
            تغییر راننده
          </button>
        </div>
      </div>

      <SubmissionStatusCard driver={driver} />

      {locked ? (
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
          برای این راننده امکان ارسال مجدد وجود ندارد. وضعیت فعلی را در کارت بالا ببینید.
        </div>
      ) : (
        <>
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] leading-6 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            اطلاعات زیر مستقیماً از دیتابیس خوانده شده است. هر تغییری بدهید، با زدن «ارسال به ربات» ابتدا ذخیره و سپس
            به سامانه مرکزی فرستاده می‌شود. پس از موفقیت، کد پیامکی برای راننده ارسال می‌گردد.
          </div>

          <DriverForm
            mode="submit"
            driverId={driver._id}
            initialValues={driverToFormValues(driver)}
            onCancel={() => onSelectDriver(null)}
            onSuccess={() => {
              setTracking(true);
              onSubmitted();
              loadDriver(driver._id);
            }}
          />

          {busyStatus && (
            <p className="flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              در حال دریافت نتیجه از ربات…
            </p>
          )}
        </>
      )}
    </div>
  );
}