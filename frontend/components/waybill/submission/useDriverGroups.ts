'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/services/api';
import type { DriverGroup } from '../types';

export function useDriverGroups(refreshKey: number) {
  const [groups, setGroups] = useState<DriverGroup[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/driver-group');
      setGroups(res.data.groups ?? []);
    } catch {
      setGroups([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load, refreshKey]);

  return { groups, loading, reload: load };
}