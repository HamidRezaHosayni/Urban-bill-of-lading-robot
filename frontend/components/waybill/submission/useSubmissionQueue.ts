'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { QueueState } from '../types';




export function useSubmissionQueue(onProgress?: () => void) {
  const [queue, setQueue] = useState<QueueState | null>(null);
  const [busy, setBusy] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const doneRef = useRef(0);
  const progressRef = useRef(onProgress);
  progressRef.current = onProgress;

  const fetchState = useCallback(async () => {
    try {
      const res = await api.get('/waybill/queue');
      const next: QueueState = res.data.queue;
      setQueue(next);
      if (next.stats.done !== doneRef.current) {
        doneRef.current = next.stats.done;
        progressRef.current?.();
      }
      return next;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => { fetchState(); }, [fetchState]);

  useEffect(() => {
    if (queue?.running) {
      if (!timerRef.current) timerRef.current = setInterval(fetchState, 2000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    };
  }, [queue?.running, fetchState]);

  const start = useCallback(async (opts: { gapSeconds: number; includeFailed: boolean; groupId?: string | null }) => {
    setBusy(true);
    try {
      const res = await api.post('/waybill/auto/start', {
        gapSeconds: opts.gapSeconds,
        includeFailed: opts.includeFailed,
        groupId: opts.groupId ?? null,
        alwaysOn: true,  // ← اضافه شد
      });
      setQueue(res.data.queue);
      doneRef.current = 0;
      toast.success(res.data.message);
      progressRef.current?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'شروع ارسال خودکار ممکن نشد.');
      await fetchState();
    } finally {
      setBusy(false);
    }
  }, [fetchState]);

  const stop = useCallback(async () => {
    setBusy(true);
    try {
      const res = await api.post('/waybill/auto/stop', {});
      setQueue(res.data.queue);
      toast.info(res.data.message);
      progressRef.current?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'توقف صف ممکن نشد.');
    } finally {
      setBusy(false);
    }
  }, []);

  return { queue, busy, start, stop, refresh: fetchState };
}