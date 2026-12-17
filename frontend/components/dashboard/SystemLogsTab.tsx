'use client';

import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { toast } from 'sonner';
import {
  ScrollText, Calendar, Search, Trash2, RefreshCw, AlertCircle,
  CheckCircle2, Info, AlertTriangle, FileText, Clock, User, Layers,
} from 'lucide-react';
import '@/app/(public)/subscription.css';

interface LogEntry {
  timestamp: string;
  level: 'info' | 'success' | 'warning' | 'error';
  module: string;
  action: string;
  userId: string | null;
  userName: string | null;
  message: string;
  ip: string | null;
  meta?: Record<string, any>;
}
interface LogDay { date: string; count?: number; }

const LEVELS = [
  { key: 'all', label: 'همه', icon: Layers, active: 'bg-slate-700 text-white dark:bg-slate-200 dark:text-slate-900' },
  { key: 'info', label: 'اطلاعات', icon: Info, active: 'bg-blue-500 text-white' },
  { key: 'success', label: 'موفقیت', icon: CheckCircle2, active: 'bg-emerald-500 text-white' },
  { key: 'warning', label: 'هشدار', icon: AlertTriangle, active: 'bg-amber-500 text-white' },
  { key: 'error', label: 'خطا', icon: AlertCircle, active: 'bg-rose-500 text-white' },
] as const;

type LevelKey = (typeof LEVELS)[number]['key'];

export default function SystemLogsTab() {
  const [days, setDays] = useState<LogDay[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [level, setLevel] = useState<LevelKey>('all');
  const [search, setSearch] = useState('');
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [filteredCount, setFilteredCount] = useState(0);
  const [loadingDays, setLoadingDays] = useState(true);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => { fetchDays(); }, []);
  useEffect(() => { if (selectedDate) fetchLogs(); }, [selectedDate, level, search]);

  const fetchDays = async () => {
    try {
      setLoadingDays(true);
      const res = await api.get('/system-logs/days');
      if (res.data.success) {
        setDays(res.data.days);
        if (res.data.days.length > 0 && !selectedDate) setSelectedDate(res.data.days[0].date);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'خطا در دریافت لیست روزها');
    } finally { setLoadingDays(false); }
  };

  const fetchLogs = async () => {
    if (!selectedDate) return;
    try {
      setLoadingLogs(true);
      const res = await api.get(`/system-logs/${selectedDate}`, { params: { level, search } });
      if (res.data.success) {
        setLogs(res.data.entries);
        setTotal(res.data.total);
        setFilteredCount(res.data.filteredCount);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'خطا در خواندن لاگ');
    } finally { setLoadingLogs(false); }
  };

  const handleDeleteDay = async () => {
    if (!selectedDate) return;
    if (!confirm(`آیا از حذف تمام لاگ‌های روز ${selectedDate} مطمئن هستید؟`)) return;
    try {
      const res = await api.delete(`/system-logs/${selectedDate}`);
      if (res.data.success) {
        toast.success(res.data.message);
        setSelectedDate(null);
        setLogs([]);
        fetchDays();
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'خطا در حذف');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* سایدبار روزها */}
      <div className="lg:col-span-3 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Calendar className="h-4 w-4 text-amber-500" /> روزها
          </h3>
          <button onClick={fetchDays} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer" title="به‌روزرسانی">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingDays ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <div className="sub-scroll space-y-1 max-h-[60vh] overflow-y-auto">
          {loadingDays ? (
            <div className="text-center py-6 text-slate-400 text-xs">در حال بارگذاری...</div>
          ) : days.length === 0 ? (
            <div className="text-center py-6 text-slate-400 text-xs">هیچ لاگی ثبت نشده</div>
          ) : days.map((d) => (
            <button key={d.date} onClick={() => setSelectedDate(d.date)}
              className={`w-full text-right px-3 py-2 rounded-lg text-xs font-mono transition-colors cursor-pointer ${
                selectedDate === d.date
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-300 dark:border-amber-700'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}>
              <span className="flex items-center justify-between">
                <span>{new Date(d.date).toLocaleDateString('fa-IR')}</span>
                {d.count != null && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                    {d.count.toLocaleString('fa-IR')}
                  </span>
                )}
              </span>
              <span className="block text-[10px] text-slate-400 mt-0.5" dir="ltr">{d.date}</span>
            </button>
          ))}
        </div>
      </div>

      {/* محتوا */}
      <div className="lg:col-span-9 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-4">
        {/* فیلترها به صورت دکمه */}
        <div className="flex flex-wrap items-center gap-2 mb-3">
          {LEVELS.map((l) => {
            const Icon = l.icon;
            const active = level === l.key;
            return (
              <button key={l.key} onClick={() => setLevel(l.key)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border ${
                  active
                    ? `${l.active} border-transparent shadow-md`
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}>
                <Icon className="h-3.5 w-3.5" />{l.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 mb-4 pb-4 border-b border-slate-200 dark:border-white/10">
          <div className="relative flex-1">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input type="text" value={search} onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو در پیام، ماژول، کاربر..."
              className="w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 py-2 pr-9 pl-3 text-sm text-slate-900 dark:text-white outline-none focus:border-amber-500" />
          </div>
          {selectedDate && (
            <button onClick={handleDeleteDay}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-rose-50 dark:bg-rose-900/20 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/40 text-sm font-medium transition-colors cursor-pointer">
              <Trash2 className="h-4 w-4" /> حذف روز
            </button>
          )}
        </div>

        {selectedDate && (
          <div className="flex flex-wrap items-center gap-3 mb-4 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{new Date(selectedDate).toLocaleDateString('fa-IR')}</span>
            <span>•</span>
            <span>{filteredCount.toLocaleString('fa-IR')} از {total.toLocaleString('fa-IR')} لاگ</span>
          </div>
        )}

        {!selectedDate ? (
          <div className="text-center py-16 text-slate-400">
            <FileText className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">یک روز را از لیست انتخاب کنید</p>
          </div>
        ) : loadingLogs ? (
          <div className="text-center py-16">
            <RefreshCw className="h-6 w-6 mx-auto animate-spin text-amber-500 mb-2" />
            <p className="text-xs text-slate-400">در حال خواندن...</p>
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <ScrollText className="h-12 w-12 mx-auto mb-3 opacity-40" />
            <p className="text-sm">{total === 0 ? 'لاگی برای این روز ثبت نشده است' : 'نتیجه‌ای با این فیلتر یافت نشد'}</p>
          </div>
        ) : (
          <div className="sub-scroll space-y-2 max-h-[65vh] overflow-y-auto">
            {logs.map((entry, idx) => <LogRow key={idx} entry={entry} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function LogRow({ entry }: { entry: LogEntry }) {
  const config: Record<string, any> = {
    info: { bg: 'bg-blue-50 dark:bg-blue-900/15', border: 'border-blue-200 dark:border-blue-800/50', icon: Info, iconColor: 'text-blue-500 dark:text-blue-400', badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300', label: 'اطلاعات' },
    success: { bg: 'bg-emerald-50 dark:bg-emerald-900/15', border: 'border-emerald-200 dark:border-emerald-800/50', icon: CheckCircle2, iconColor: 'text-emerald-500 dark:text-emerald-400', badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300', label: 'موفقیت' },
    warning: { bg: 'bg-amber-50 dark:bg-amber-900/15', border: 'border-amber-200 dark:border-amber-800/50', icon: AlertTriangle, iconColor: 'text-amber-500 dark:text-amber-400', badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300', label: 'هشدار' },
    error: { bg: 'bg-rose-50 dark:bg-rose-900/15', border: 'border-rose-200 dark:border-rose-800/50', icon: AlertCircle, iconColor: 'text-rose-500 dark:text-rose-400', badge: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300', label: 'خطا' },
  };
  const c = config[entry.level] || { bg: 'bg-slate-50 dark:bg-slate-800/50', border: 'border-slate-200 dark:border-white/10', icon: Info, iconColor: 'text-slate-400', badge: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300', label: entry.level };
  const Icon = c.icon;
  const time = new Date(entry.timestamp).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className={`rounded-xl border ${c.bg} ${c.border} p-3 hover:shadow-sm transition-shadow`}>
      <div className="flex items-start gap-3">
        <div className={`shrink-0 mt-0.5 ${c.iconColor}`}><Icon className="h-5 w-5" /></div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${c.badge}`}>{c.label}</span>
            <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">{entry.module}</span>
            <span className="text-[11px] font-mono text-slate-400 dark:text-slate-500">{entry.action}</span>
            <span className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 mr-auto" dir="ltr"><Clock className="h-3 w-3" />{time}</span>
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">{entry.message}</p>
          <div className="flex flex-wrap gap-3 mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {entry.userName && <span className="flex items-center gap-1"><User className="h-3 w-3" />{entry.userName}</span>}
            {entry.ip && <span dir="ltr" className="font-mono">IP: {entry.ip}</span>}
          </div>
        </div>
      </div>
    </div>
  );
}