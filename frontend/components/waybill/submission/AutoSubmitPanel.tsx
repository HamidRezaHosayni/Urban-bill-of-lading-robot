'use client';

import { useState } from 'react';
import { AlertTriangle, Bot, CheckCircle2, Clock, Loader2, MessageSquare, OctagonX, Users, Zap } from 'lucide-react';
import type { DriverGroup, DriverStats, QueueState } from '../types';
import { cn, faDateTime } from '../utils';

const selectClass =
  'cursor-pointer rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 outline-none focus:border-cyan-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200';

export default function AutoSubmitPanel({
  queue, stats, busy, groups, onStart, onStop,
}: {
  queue: QueueState | null;
  stats: DriverStats;
  busy: boolean;
  groups: DriverGroup[];
  onStart: (opts: { gapSeconds: number; includeFailed: boolean; groupId: string | null; alwaysOn: boolean }) => void;
  onStop: () => void;
}) {

  const [gapSeconds, setGapSeconds] = useState(5);
  const [includeFailed, setIncludeFailed] = useState(true);
  const [scope, setScope] = useState<string>('all');

  const isOn = Boolean(queue?.running);
  const eligible = includeFailed ? stats.unsent : stats.pending;
  const total = queue?.stats.total ?? 0;
  const done = queue?.stats.done ?? 0;
  const percent = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;

  const scopeGroup = groups.find((g) => g._id === scope) ?? null;

  const handleStart = () => {
    onStart({
      gapSeconds,
      includeFailed,
      groupId: scope === 'all' ? null : scope,
      alwaysOn: true,  
    });
  };


  return (
    <div className={cn(
      'overflow-hidden rounded-2xl border border-b-4 transition-colors duration-300',
      isOn
        ? 'border-cyan-300 border-b-cyan-400 bg-gradient-to-l from-cyan-50 via-white to-white dark:border-cyan-500/40 dark:border-b-cyan-950 dark:from-cyan-950/40 dark:via-slate-900/90 dark:to-slate-900/90'
        : 'border-slate-200 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80'
    )}>
      <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-lg transition-colors',
            isOn ? 'bg-gradient-to-br from-cyan-500 to-teal-600 shadow-cyan-500/30' : 'bg-gradient-to-br from-slate-500 to-slate-700')}>
            <Bot className={cn('h-5 w-5', isOn && 'animate-pulse')} />
          </span>
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">ارسال خودکار بارنامه‌ها</p>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              {isOn
                ? (queue?.groupName ? `در حال ثبت برای گروه «${queue.groupName}»` : 'در حال ثبت برای همه راننده‌ها')
                : `${eligible} راننده آماده ارسال — محدوده: ${scopeGroup ? `گروه «${scopeGroup.name}»` : 'همه راننده‌ها'}`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isOn && (
            <>
              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                محدوده
                <select value={scope} onChange={(e) => setScope(e.target.value)} className={selectClass} aria-label="محدوده ارسال">
                  <option value="all">همه راننده‌ها</option>
                  {groups.map((g) => (
                    <option key={g._id} value={g._id}>گروه {g.name} ({g.memberCount})</option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                فاصله
                <select value={gapSeconds} onChange={(e) => setGapSeconds(Number(e.target.value))} className={selectClass}>
                  {[3, 5, 10, 20].map((n) => <option key={n} value={n}>{n} ثانیه</option>)}
                </select>
              </label>

              <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-300">
                <input type="checkbox" checked={includeFailed} onChange={(e) => setIncludeFailed(e.target.checked)}
                  className="h-3.5 w-3.5 cursor-pointer accent-cyan-600" />
                تلاش مجدد ناموفق‌ها
              </label>

             
            </>
          )}

          {isOn ? (
            <button type="button" onClick={onStop} disabled={busy || queue?.stopRequested}
              className="flex cursor-pointer items-center gap-2 rounded-xl border-t border-rose-300/60 border-b-4 border-b-rose-800 bg-gradient-to-b from-rose-500 to-red-600 px-4 py-2.5 text-xs font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:opacity-60 dark:border-b-rose-950">
              <OctagonX className="h-4 w-4" />
              {queue?.stopRequested ? 'در حال توقف…' : 'توقف صف'}
            </button>
          ) : (
            <button type="button" role="switch" aria-checked={false} onClick={handleStart}
              disabled={busy}
              title="شروع ارسال خودکار"
              className="group flex cursor-pointer items-center gap-2.5 rounded-full border border-slate-300 bg-slate-200/90 p-1.5 pl-4 shadow-inner transition-colors disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-slate-950">
              <span className="flex h-8 w-8 items-center justify-center rounded-full border-t border-white/60 border-b-2 border-b-slate-500 bg-gradient-to-br from-slate-400 to-slate-600 text-white shadow-md transition-transform group-hover:scale-105">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              </span>
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">روشن کردن</span>
            </button>
          )}
        </div>
      </div>

      {/* بنر محدوده در حال اجرا */}
      {isOn && (
        <div className="flex items-center gap-2 border-t border-cyan-200/60 bg-cyan-50/70 px-4 py-2 text-[11px] font-bold text-cyan-800 dark:border-cyan-500/20 dark:bg-cyan-500/5 dark:text-cyan-200">
          <Users className="h-3.5 w-3.5" />
          {queue?.groupName
            ? `در حال ثبت بارنامه برای گروه «${queue.groupName}»`
            : 'در حال ثبت بارنامه برای همه راننده‌ها'}
            <span className="mr-auto rounded-full bg-cyan-500/20 px-2 py-0.5 text-[10px] font-bold">
              ⚡ ربات فعال — هر ۶۰ ثانیه رفرش
            </span>
        </div>
      )}


      {isOn && (
        <div className="drv-fade space-y-3 border-t border-cyan-200/60 p-4 dark:border-cyan-500/20">
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {queue?.current
                  ? (queue.current.driverId
                    ? `در حال پردازش: ${queue.current.name}`
                    : queue.current.name)
                  : (queue?.alwaysOn ? 'در انتظار راننده واجد شرایط بعدی…' : 'در حال آماده‌سازی راننده بعدی…')}
              </span>
              <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {queue?.alwaysOn ? '∞' : `${done} / ${total}`}
              </span>
            </div>
            {!queue?.alwaysOn && (
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-950">
                <div className="h-full rounded-full bg-gradient-to-l from-cyan-400 to-teal-500 transition-all duration-500" style={{ width: `${percent}%` }} />
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              { label: 'پیامک ارسال شد', value: queue?.stats.awaiting ?? 0, icon: MessageSquare, color: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'ناموفق', value: queue?.stats.failed ?? 0, icon: AlertTriangle, color: 'text-rose-600 dark:text-rose-400' },
              { label: 'رد شده', value: queue?.stats.skipped ?? 0, icon: Clock, color: 'text-amber-600 dark:text-amber-400' },
              { label: queue?.alwaysOn ? 'در صف' : 'باقی‌مانده', value: queue?.itemsLeft ?? 0, icon: Bot, color: 'text-blue-600 dark:text-blue-400' },
            ].map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-2 dark:border-white/10 dark:bg-slate-950/50">
                  <Icon className={cn('h-4 w-4 shrink-0', s.color)} />
                  <span className="min-w-0">
                    <span className="block text-sm font-bold tabular-nums text-slate-900 dark:text-white">{s.value}</span>
                    <span className="block truncate text-[10px] text-slate-500 dark:text-slate-400">{s.label}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {Boolean(queue?.alerts?.length) && (
        <div className="space-y-2 border-t border-rose-200 bg-rose-50/70 p-4 dark:border-rose-500/25 dark:bg-rose-500/5">
          <p className="flex items-center gap-2 text-xs font-bold text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4" />
            هشدار بحرانی — ارسال برای این حساب‌ها متوقف شد
          </p>
          {queue!.alerts.map((a) => (
            <div key={`${a.driverId}-${a.at}`} className="rounded-lg border border-rose-200 bg-white px-3 py-2 text-[11px] leading-5 dark:border-rose-500/30 dark:bg-slate-900">
              <span className="font-bold text-rose-700 dark:text-rose-300">{a.name}</span>
              <span dir="ltr" className="mx-2 font-mono text-slate-400">{a.nationalCode}</span>
              <p className="mt-0.5 text-rose-600 dark:text-rose-400">{a.message}</p>
            </div>
          ))}
        </div>
      )}

      {Boolean(queue?.results?.length) && (
        <div className="border-t border-slate-100 p-4 dark:border-white/5">
          <p className="mb-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">آخرین نتایج ارسال</p>
          <div className="drv-scroll max-h-52 space-y-1.5 overflow-y-auto">
            {queue!.results.map((r, i) => (
              <div key={`${r.driverId}-${r.at}-${i}`} className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] dark:border-white/5 dark:bg-slate-950/50">
                {r.status === 'awaiting_otp' || r.ok
                  ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                  : <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" />}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-bold text-slate-800 dark:text-slate-100">{r.name}</span>
                    <span className="shrink-0 text-[10px] text-slate-400">{faDateTime(r.at)}</span>
                  </div>
                  <p className="mt-0.5 leading-5 text-slate-600 dark:text-slate-400">{r.message}</p>
                  {r.documentId && (
                    <p dir="ltr" className="mt-0.5 text-right font-mono text-[10px] text-emerald-600 dark:text-emerald-400">documentId: {r.documentId}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}