'use client';

import { useEffect, useMemo, useState } from 'react';
import { api } from '@/services/api';
import { toast } from 'sonner';
import {
  Search, Crown, Infinity as InfinityIcon, CalendarDays, UserCheck, X,
  History, RefreshCw, BadgeCheck, Timer, Users, Sparkles, Check,
} from 'lucide-react';
import '@/app/(public)/subscription.css';

interface UserItem { _id: string; firstName: string; lastName: string; username: string; mobile: string; isActive: boolean; role?: string; subscriptionPlan?: string | null; }
interface Subscriber {
  user: UserItem; planKey: string | null; purchasedAt: string | null; expiresAt: string | null;
  unlimited: boolean; expired: boolean; activations: number; lastPrice?: number; lastActivatedByName: string;
}
interface DetailRecord { _id: string; planTitle: string; planKey: string; price: number; purchasedAt: string; expiresAt: string | null; activatedByName: string; note: string; createdAt: string; }
interface Plan { key: string; title: string; months: number; price: number; }

const PLAN_OPTIONS = [
  { key: '1m', label: 'یک ماهه', months: 1 },
  { key: '2m', label: 'دو ماهه', months: 2 },
  { key: '3m', label: 'سه ماهه', months: 3 },
  { key: '1y', label: 'یک ساله', months: 12 },
  { key: 'unlimited', label: 'نامحدود', months: 0 },
];

const todayStr = () => new Date().toISOString().slice(0, 10);
const faDate = (d: string | null) => d ? new Date(d).toLocaleDateString('fa-IR') : '—';
const addMonths = (dateStr: string, months: number) => {
  const d = new Date(dateStr);
  d.setMonth(d.getMonth() + months);
  return d;
};

export default function SubscriptionActivationTab() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [planKey, setPlanKey] = useState('1m');
  const [startDate, setStartDate] = useState(todayStr());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<{ user: UserItem; records: DetailRecord[] } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [u, s, p] = await Promise.allSettled([
        api.get('/users'),
        api.get('/subscription/subscribers'),
        api.get('/payment'),
      ]);
      if (u.status === 'fulfilled' && u.value.data.success) setUsers(u.value.data.data);
      if (s.status === 'fulfilled' && s.value.data.success) setSubscribers(s.value.data.subscribers);
      if (p.status === 'fulfilled' && p.value.data.success) setPlans(p.value.data.settings.plans || []);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'خطا در دریافت اطلاعات');
    } finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => users.filter((u) =>
    `${u.firstName} ${u.lastName} ${u.username} ${u.mobile}`.toLowerCase().includes(search.toLowerCase())
  ), [users, search]);

  const stats = useMemo(() => ({
    total: subscribers.length,
    active: subscribers.filter((s) => !s.expired && !s.unlimited).length,
    unlimited: subscribers.filter((s) => s.unlimited).length,
    expired: subscribers.filter((s) => s.expired).length,
  }), [subscribers]);

  const selectedPlan = PLAN_OPTIONS.find((p) => p.key === planKey)!;
  const price = plans.find((p) => p.key === planKey)?.price ?? 0;
  const previewExpiry = planKey === 'unlimited' ? null : addMonths(startDate, selectedPlan.months);

  const activate = async () => {
    if (!selectedUser) return toast.error('ابتدا یک کاربر را انتخاب کنید');
    setSubmitting(true);
    try {
      const res = await api.post('/subscription/activate', { userId: selectedUser._id, planKey, startDate, note });
      if (res.data.success) {
        toast.success(res.data.message);
        setSelectedUser(null); setNote(''); setPlanKey('1m'); setStartDate(todayStr()); setSearch('');
        load();
      } else toast.error(res.data.message);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'خطا در فعال‌سازی');
    } finally { setSubmitting(false); }
  };

  const openDetail = async (userId: string) => {
    try {
      const res = await api.get(`/subscription/user/${userId}`);
      if (res.data.success) setDetail({ user: res.data.user, records: res.data.records });
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'خطا در دریافت جزئیات');
    }
  };

  const inputCls = 'w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-amber-500 transition-colors';

  if (loading) {
    return (
      <div className="py-16 text-center space-y-3">
        <RefreshCw className="h-7 w-7 mx-auto animate-spin text-amber-500" />
        <p className="text-sm text-slate-400">در حال بارگذاری...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* آمار */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'کل مشترکین', value: stats.total, icon: Users, cls: 'from-cyan-500 to-blue-600' },
          { label: 'اشتراک فعال', value: stats.active, icon: BadgeCheck, cls: 'from-emerald-500 to-green-600' },
          { label: 'نامحدود', value: stats.unlimited, icon: InfinityIcon, cls: 'from-amber-500 to-orange-600' },
          { label: 'منقضی شده', value: stats.expired, icon: Timer, cls: 'from-rose-500 to-red-600' },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-4" style={{ animationDelay: `${i * 0.06}s` }}>
              <div className={`mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${s.cls} text-white shadow-lg`}><Icon className="h-4 w-4" /></div>
              <p className="text-xl font-black text-slate-900 dark:text-white">{s.value.toLocaleString('fa-IR')}</p>
              <p className="text-xs text-slate-500">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* فرم فعال‌سازی */}
      <div className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-5">
        <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-4">
          <UserCheck className="h-5 w-5 text-emerald-500" /> فعال‌سازی اشتراک کاربر
        </h3>

        <div className="relative mb-3">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی نام، نام کاربری یا موبایل..." className={`${inputCls} pr-9`} />
        </div>

        {search && !selectedUser && (
          <div className="sub-scroll max-h-48 overflow-y-auto space-y-1 mb-4">
            {filtered.slice(0, 20).map((u) => (
              <button key={u._id} onClick={() => { setSelectedUser(u); setSearch(''); }}
                className="w-full text-right px-3 py-2 rounded-lg text-sm cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors">
                {u.firstName} {u.lastName} — <span className="font-mono text-xs">{u.username}</span>
                <span className={`mr-2 text-[10px] px-1.5 py-0.5 rounded-full font-bold ${u.isActive ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300' : 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'}`}>
                  {u.isActive ? 'فعال' : 'غیرفعال'}
                </span>
              </button>
            ))}
            {filtered.length === 0 && <p className="text-sm text-slate-400 py-2 text-center">کاربری یافت نشد</p>}
          </div>
        )}

        {selectedUser && (
          <div className="sub-pop rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-900/10 p-4 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                کاربر: {selectedUser.firstName} {selectedUser.lastName} <span className="font-mono text-xs text-slate-500">({selectedUser.username})</span>
              </p>
              <button onClick={() => setSelectedUser(null)} className="p-1.5 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer"><X className="h-4 w-4 text-slate-500" /></button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PLAN_OPTIONS.map((p) => (
                <button key={p.key} onClick={() => setPlanKey(p.key)}
                  className={`rounded-xl border p-3 text-center cursor-pointer transition-all ${
                    planKey === p.key
                      ? 'border-amber-400 bg-amber-500/10 ring-2 ring-amber-400/40'
                      : 'border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5'
                  }`}>
                  {p.key === 'unlimited' ? <InfinityIcon className="h-4 w-4 mx-auto mb-1 text-amber-500" /> : <Sparkles className="h-4 w-4 mx-auto mb-1 text-cyan-500" />}
                  <p className="text-xs font-bold text-slate-900 dark:text-white">{p.label}</p>
                  {p.key !== 'unlimited' && (
                    <p className="text-[10px] text-slate-500 mt-0.5">{(plans.find((x) => x.key === p.key)?.price ?? 0).toLocaleString('fa-IR')} ت</p>
                  )}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1 flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" /> تاریخ شروع اشتراک</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} disabled={planKey === 'unlimited'} className={`${inputCls} disabled:opacity-50`} />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">یادداشت (اختیاری)</label>
                <input placeholder="مثلاً رسید شماره ۱۲۳" value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
              </div>
            </div>

            <div className="rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2">
              <Crown className="h-4 w-4 text-amber-500" />
              {planKey === 'unlimited' ? (
                <span>اشتراک نامحدود ثبت می‌شود؛ <b>بدون تاریخ انقضا</b>.</span>
              ) : (
                <span>
                  مبلغ: <b>{price.toLocaleString('fa-IR')} تومان</b> • شروع: <b>{faDate(startDate)}</b> • انقضا: <b>{previewExpiry ? previewExpiry.toLocaleDateString('fa-IR') : '—'}</b>
                </span>
              )}
            </div>

            <button onClick={activate} disabled={submitting}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-l from-emerald-500 to-green-600 text-white text-sm font-black shadow-lg shadow-emerald-500/25 hover:brightness-110 active:translate-y-0.5 disabled:opacity-60 cursor-pointer border-b-4 border-b-emerald-900 transition-all">
              <Check className="h-4 w-4" /> {submitting ? 'در حال ثبت...' : 'ثبت و فعال‌سازی اشتراک'}
            </button>
          </div>
        )}
      </div>

      {/* لیست مشترکین */}
      <div className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <History className="h-5 w-5 text-cyan-500" /> کاربران دارای اشتراک ({subscribers.length.toLocaleString('fa-IR')})
          </h3>
          <button onClick={load} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer" title="به‌روزرسانی">
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {subscribers.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">هنوز اشتراکی ثبت نشده است.</p>
        ) : (
          <div className="sub-scroll space-y-2 max-h-[50vh] overflow-y-auto">
            {subscribers.map((s) => (
              <button key={s.user._id} onClick={() => openDetail(s.user._id)}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 text-right cursor-pointer transition-colors">
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                    {s.user.firstName} {s.user.lastName}
                    <span className="font-mono text-xs text-slate-400 mr-2">{s.user.username}</span>
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {s.unlimited ? 'نامحدود' : `انقضا: ${faDate(s.expiresAt)}`} • {s.activations.toLocaleString('fa-IR')} بار فعال‌سازی • توسط {s.lastActivatedByName}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {s.unlimited && <InfinityIcon className="h-4 w-4 text-amber-500" />}
                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                    s.unlimited ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300'
                      : s.expired ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                  }`}>
                    {s.unlimited ? 'نامحدود' : s.expired ? 'منقضی' : 'فعال'}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* مودال جزئیات */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="sub-pop bg-white dark:bg-slate-900 rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] overflow-hidden border border-slate-200 dark:border-white/10 flex flex-col">
            <div className="flex items-center justify-between p-5 border-b border-slate-200 dark:border-white/10">
              <h3 className="font-bold text-slate-900 dark:text-white">
                جزئیات اشتراک — {detail.user.firstName} {detail.user.lastName}
              </h3>
              <button onClick={() => setDetail(null)} className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>
            <div className="sub-scroll p-5 space-y-3 overflow-y-auto">
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/60 p-3 text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-3">
                <span dir="ltr" className="font-mono">{detail.user.mobile}</span>
                <span>وضعیت حساب: <b className={detail.user.isActive ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>{detail.user.isActive ? 'فعال' : 'غیرفعال'}</b></span>
              </div>
              {detail.records.map((r) => (
                <div key={r._id} className="rounded-xl border border-slate-200 dark:border-white/10 p-4 space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1">
                      {r.planKey === 'unlimited' ? <InfinityIcon className="h-4 w-4 text-amber-500" /> : <Crown className="h-4 w-4 text-amber-500" />}
                      {r.planTitle}
                    </p>
                    <span className="text-xs font-mono text-slate-500">{r.price.toLocaleString('fa-IR')} تومان</span>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" />
                    شروع: {faDate(r.purchasedAt)} — انقضا: {r.expiresAt ? faDate(r.expiresAt) : 'نامحدود'}
                  </p>
                  <p className="text-xs text-slate-500">ثبت توسط: {r.activatedByName} در {faDate(r.createdAt)}</p>
                  {r.note && <p className="text-xs text-slate-400">یادداشت: {r.note}</p>}
                </div>
              ))}
              {detail.records.length === 0 && <p className="text-sm text-slate-400 text-center py-4">رکوردی یافت نشد.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}