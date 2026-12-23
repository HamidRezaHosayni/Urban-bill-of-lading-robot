'use client';

import { useEffect, useState } from 'react';
import { cn, formatCountdown, msLeft } from '../utils';

export default function TimeLeft({ iso, className }: { iso?: string | null; className?: string }) {
  const [ms, setMs] = useState(() => msLeft(iso));

  useEffect(() => {
    setMs(msLeft(iso));
    if (!iso) return;
    const t = setInterval(() => setMs(msLeft(iso)), 1000);
    return () => clearInterval(t);
  }, [iso]);

  if (!iso) return null;

  return (
    <span className={cn('font-mono tabular-nums', className)}>
      {ms > 0 ? formatCountdown(ms) : '۰:۰۰'}
    </span>
  );
}