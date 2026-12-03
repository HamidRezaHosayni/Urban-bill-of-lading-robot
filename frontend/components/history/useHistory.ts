'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import type { HistoryDriver } from './types';

export function useHistoryDrivers() {
  const [drivers, setDrivers] = useState<HistoryDriver[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reqId = useRef(0);

  const load = useCallback(async (term: string) => {
    const id = ++reqId.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/history/drivers', { params: { search: term } });
      if (id !== reqId.current) return;
      setDrivers(res.data.drivers ?? []);
    } catch (e: any) {
      if (id !== reqId.current) return;
      setError(e?.response?.data?.message || 'دریافت لیست رانندگان ممکن نشد.');
      setDrivers([]);
    } finally {
      if (id === reqId.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => load(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, load]);

  const refresh = useCallback(() => load(search.trim()), [load, search]);

  return { drivers, search, setSearch, loading, error, refresh };
}

export default useHistoryDrivers;