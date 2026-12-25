'use client';

import {
  AlertTriangle, Bot, CheckCircle2, Clock, Loader2, Lock, MessageSquare, ShieldAlert, Truck,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { BotStatus } from '../types';
import { cn } from '../utils';

export const STATUS_META: Record<BotStatus, { label: string; icon: LucideIcon; chip: string; dot: string; ring: string; spin?: boolean }> = {
  pending: { label: 'ارسال نشده', icon: Clock, chip: 'bg-slate-500/12 text-slate-600 border-slate-300/70 dark:text-slate-300 dark:border-white/15', dot: 'bg-slate-400', ring: 'ring-slate-400/40' },
  queued: { label: 'در صف', icon: Bot, chip: 'bg-indigo-500/12 text-indigo-700 border-indigo-300/70 dark:text-indigo-300 dark:border-indigo-500/30', dot: 'bg-indigo-500', ring: 'ring-indigo-400/50' },
  running: { label: 'در حال ارسال', icon: Bot, chip: 'bg-blue-500/12 text-blue-700 border-blue-300/70 dark:text-blue-300 dark:border-blue-500/30', dot: 'bg-blue-500', ring: 'ring-blue-400/50', spin: true },
  awaiting_otp: { label: 'در انتظار پیامک', icon: MessageSquare, chip: 'bg-teal-500/12 text-teal-700 border-teal-300/70 dark:text-teal-300 dark:border-teal-500/30', dot: 'bg-teal-500', ring: 'ring-teal-400/50' },
  verifying: { label: 'در حال تأیید کد', icon: Loader2, chip: 'bg-violet-500/12 text-violet-700 border-violet-300/70 dark:text-violet-300 dark:border-violet-500/30', dot: 'bg-violet-500', ring: 'ring-violet-400/50', spin: true },
  success: { label: 'ثبت نهایی', icon: CheckCircle2, chip: 'bg-emerald-500/12 text-emerald-700 border-emerald-300/70 dark:text-emerald-300 dark:border-emerald-500/30', dot: 'bg-emerald-500', ring: 'ring-emerald-400/50' },
  failed: { label: 'ناموفق', icon: AlertTriangle, chip: 'bg-rose-500/12 text-rose-700 border-rose-300/70 dark:text-rose-300 dark:border-rose-500/30', dot: 'bg-rose-500', ring: 'ring-rose-400/50' },
  locked: { label: 'قفل موقت', icon: Lock, chip: 'bg-amber-500/12 text-amber-700 border-amber-300/70 dark:text-amber-300 dark:border-amber-500/30', dot: 'bg-amber-500', ring: 'ring-amber-400/50' },
  blocked: { label: 'مسدود', icon: ShieldAlert, chip: 'bg-red-600/12 text-red-700 border-red-400/70 dark:text-red-300 dark:border-red-500/40', dot: 'bg-red-600', ring: 'ring-red-500/50' },
  in_trip: { label: 'ثبت شده · در سفر', icon: Truck, chip: 'bg-emerald-500/12 text-emerald-700 border-emerald-300/70 dark:text-emerald-300 dark:border-emerald-500/30', dot: 'bg-emerald-500', ring: 'ring-emerald-400/50' },
};

export default function DriverStatusBadge({ status, size = 'md' }: { status: BotStatus; size?: 'sm' | 'md' }) {
  const meta = STATUS_META[status] ?? STATUS_META.pending;
  const Icon = meta.icon;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border font-medium', meta.chip,
      size === 'sm' ? 'px-2 py-0.5 text-[10px]' : 'px-2.5 py-1 text-[11px]')}>
      <Icon className={cn('h-3.5 w-3.5', meta.spin && 'animate-spin')} />
      {meta.label}
    </span>
  );
}