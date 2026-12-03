'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { HistoryFilters, HistoryResponse, HistoryTab } from './types';
import { EMPTY_HISTORY_FILTERS } from './types';

export function useDriverHistory(driverId: string) {
  const [tab, setTab] = useState<HistoryTab>('real');
  const [filters, setFilters] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const [applied, setApplied] = useState<HistoryFilters>(EMPTY_HISTORY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [data, setData] = useState<HistoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reqId = useRef(0);
  const lastKey = useRef<string>('');
  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        tab,
        draw: String(page),
        start: String((page - 1) * pageSize),
        length: String(pageSize),
      });
      Object.entries(applied).forEach(([k, v]) => { if (v) params.set(k, v); });

      const res = await api.get(`/history/${driverId}?${params.toString()}`, {
        timeout: 180000,
        signal: controller.signal,
      });
      if (id !== reqId.current) return;
      setData(res.data);
    } catch (e: any) {
      if (e?.code === 'ERR_CANCELED' || e?.name === 'CanceledError') return;
      if (id !== reqId.current) return;
      setError(e?.response?.data?.message || 'دریافت تاریخچه ممکن نشد.');
      setData(null);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, [driverId, tab, applied, page, pageSize]);

  // جلوگیری از درخواست تکراری (StrictMode در dev دوبار effect را اجرا می‌کند)
  useEffect(() => {
    const key = `${driverId}|${tab}|${JSON.stringify(applied)}|${page}|${pageSize}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    load();
  }, [driverId, tab, applied, page, pageSize, load]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const patchFilters = (p: Partial<HistoryFilters>) => setFilters((f) => ({ ...f, ...p }));

  const search = () => { setApplied(filters); setPage(1); };

  const reset = () => {
    setFilters(EMPTY_HISTORY_FILTERS);
    setApplied(EMPTY_HISTORY_FILTERS);
    setPage(1);
  };

  const changeTab = (t: HistoryTab) => { setTab(t); setPage(1); };
  const changePageSize = (s: number) => { setPageSize(s); setPage(1); };

  return {
    tab, changeTab,
    filters, patchFilters, search, reset,
    page, setPage, pageSize, changePageSize,
    data, loading, error, refresh: load,
  };
}