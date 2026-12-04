'use client';

import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  MessageSquare,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { DriverStats, StatusFilter } from '../types';
import { cn } from '../utils';

export default function DriverStatsBar({
  stats,
  active,
  onSelect,
}: {
  stats: DriverStats;
  active: StatusFilter;
  onSelect: (status: StatusFilter) => void;
}) {
  const cards: {
    key: StatusFilter;
    label: string;
    icon: LucideIcon;
    value: number;
    accent: string;
    active: string;
  }[] = [
    {
      key: 'all',
      label: 'کل رانندگان',
      icon: Users,
      value: stats.total,
      accent: 'from-slate-500 to-slate-700',
      active: 'border-slate-400 ring-2 ring-slate-400/30',
    },
    {
      key: 'pending',
      label: 'ارسال نشده',
      icon: Clock,
      value: stats.pending,
      accent: 'from-amber-500 to-orange-600',
      active: 'border-amber-400 ring-2 ring-amber-400/30',
    },
    {
      key: 'processing',
      label: 'در صف / ارسال',
      icon: Bot,
      value: stats.processing,
      accent: 'from-blue-500 to-indigo-600',
      active: 'border-blue-400 ring-2 ring-blue-400/30',
    },
    {
      key: 'awaiting_otp',
      label: 'در انتظار پیامک',
      icon: MessageSquare,
      value: stats.awaiting_otp,
      accent: 'from-teal-500 to-cyan-600',
      active: 'border-teal-400 ring-2 ring-teal-400/30',
    },
    {
      key: 'success',
      label: 'ثبت نهایی',
      icon: CheckCircle2,
      value: stats.success,
      accent: 'from-emerald-500 to-teal-600',
      active: 'border-emerald-400 ring-2 ring-emerald-400/30',
    },
    {
      key: 'problem',
      label: 'مشکل‌دار',
      icon: AlertTriangle,
      value: stats.problem,
      accent: 'from-rose-500 to-red-600',
      active: 'border-rose-400 ring-2 ring-rose-400/30',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = active === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelect(card.key)}
            className={cn(
              'group flex cursor-pointer items-center gap-2.5 rounded-xl border bg-white p-2.5 text-right transition-all duration-200 hover:-translate-y-0.5 dark:bg-slate-900/70',
              isActive
                ? card.active
                : 'border-slate-200 border-b-2 border-b-slate-300 dark:border-white/10 dark:border-b-slate-950'
            )}
          >
            <span
              className={cn(
                'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-md',
                card.accent
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4',
                  card.key === 'processing' && card.value > 0 && 'animate-pulse'
                )}
              />
            </span>
            <span className="min-w-0">
              <span className="block text-lg font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
                {card.value}
              </span>
              <span className="block truncate text-[11px] text-slate-500 dark:text-slate-400">
                {card.label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}