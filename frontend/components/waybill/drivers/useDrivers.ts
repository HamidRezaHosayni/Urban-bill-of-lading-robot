'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { Driver, DriverStats, SortKey, StatusFilter } from '../types';

export interface DriverFilters {
  search: string;
  status: StatusFilter;
  city: string;
  sort: SortKey;
  page: number;
  limit: number;
}

export const DEFAULT_FILTERS: DriverFilters = {
  search: '',
  status: 'all',
  city: 'all',
  sort: 'newest',
  page: 1,
  limit: 8,
};

const EMPTY_STATS: DriverStats = {
  total: 0,
  pending: 0,
  queued: 0,
  running: 0,
  awaiting_otp: 0,
  success: 0,
  failed: 0,
  locked: 0,
  blocked: 0,
  processing: 0,
  problem: 0,
  unsent: 0,
};

export function useDrivers(refreshKey: number, live = false) {
  const [filters, setFilters] = useState<DriverFilters>(DEFAULT_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [items, setItems] = useState<Driver[]>([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<DriverStats>(EMPTY_STATS);
  const [cities, setCities] = useState<string[]>([]);
  const requestId = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const patchFilters = useCallback((patch: Partial<DriverFilters>) => {
    setFilters((prev) => ({ ...prev, ...patch, page: patch.page ?? 1 }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
    setDebouncedSearch('');
  }, []);

  const load = useCallback(
    async (silent = false) => {
      const id = ++requestId.current;
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await api.get('/driver', {
          params: {
            search: debouncedSearch,
            status: filters.status,
            city: filters.city,
            sort: filters.sort,
            page: filters.page,
            limit: filters.limit,
          },
        });
        if (id !== requestId.current) return;
        setItems(res.data.items ?? []);
        setTotal(res.data.total ?? 0);
        setPages(res.data.pages ?? 1);
      } catch (err: any) {
        if (id !== requestId.current) return;
        setError(err?.response?.data?.message || 'دریافت لیست رانندگان ممکن نشد.');
        setItems([]);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [debouncedSearch, filters.status, filters.city, filters.sort, filters.page, filters.limit]
  );

  const loadMeta = useCallback(async () => {
    try {
      const res = await api.get('/driver/meta');
      setStats(res.data.stats ?? EMPTY_STATS);
      setCities(res.data.cities ?? []);
    } catch {
      /* متا اختیاری است */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  useEffect(() => {
    loadMeta();
  }, [loadMeta, refreshKey]);

  useEffect(() => {
    if (!live) return;
    const timer = setInterval(() => {
      load(true);
      loadMeta();
    }, 3000);
    return () => clearInterval(timer);
  }, [live, load, loadMeta]);

  const isFiltered =
    filters.search !== '' ||
    filters.status !== 'all' ||
    filters.city !== 'all' ||
    filters.sort !== 'newest';

  return {
    items,
    total,
    pages,
    loading,
    error,
    stats,
    cities,
    filters,
    isFiltered,
    patchFilters,
    resetFilters,
    reload: () => load(false),
    reloadMeta: loadMeta,
  };
}