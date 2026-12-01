'use client';

import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Pencil, RefreshCw, X } from 'lucide-react';
import { api } from '@/services/api';
import type { Driver } from '../types';
import { driverFullName } from '../utils';
import DriverForm from '../driver-form/DriverForm';
import { driverToFormValues } from '../driver-form/driverFormSchema';
import DriverStatusBadge from './DriverStatusBadge';

export default function DriverEditPanel({
  driverId, onSaved, onClose,
}: {
  driverId: string;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [driver, setDriver] = useState<Driver | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/driver/${driverId}`);
      setDriver(res.data.driver);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'دریافت اطلاعات راننده ممکن نشد.');
    } finally {
      setLoading(false);
    }
  }, [driverId]);

  useEffect(() => { load(); }, [load]);

  if (loading) {
    return (
      <div className="space-y-3 rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white p-4 dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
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
          <button type="button" onClick={load}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-rose-700">
            <RefreshCw className="h-3.5 w-3.5" />
            تلاش مجدد
          </button>
          <button type="button" onClick={onClose}
            className="cursor-pointer rounded-lg bg-slate-200 px-4 py-2 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-200">
            بستن تب
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 border-b-4 border-b-amber-300 bg-gradient-to-l from-amber-50 to-white p-4 dark:border-amber-500/25 dark:border-b-amber-950 dark:from-amber-950/30 dark:to-slate-900/80">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-lg shadow-amber-500/25">
            <Pencil className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">ویرایش {driverFullName(driver)}</h2>
            <p dir="ltr" className="mt-0.5 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">{driver.nationalCode}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <DriverStatusBadge status={driver.botStatus} />
          <button type="button" onClick={onClose} aria-label="بستن تب ویرایش"
            className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 transition-colors hover:text-rose-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-400">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <DriverForm mode="edit" driverId={driver._id} initialValues={driverToFormValues(driver)} onSuccess={onSaved} onCancel={onClose} />
    </div>
  );
}