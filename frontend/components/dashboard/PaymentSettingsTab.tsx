'use client';

import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { toast } from 'sonner';
import { CreditCard, Plus, Trash2, Save, MessageCircle, Tag, Landmark, RefreshCw } from 'lucide-react';
import '@/app/(public)/subscription.css';

interface Card { cardNumber: string; shebaNumber: string; ownerName: string; bankName: string; enabled: boolean; }
interface Plan { key: string; title: string; months: number; price: number; }
interface Contact { socialNetwork: string; socialId: string; displayName: string; }

const NETWORKS = [
  { value: 'telegram', label: 'تلگرام' },
  { value: 'whatsapp', label: 'واتساپ' },
  { value: 'instagram', label: 'اینستاگرام' },
  { value: 'eitaa', label: 'ایتا' },
  { value: 'rubika', label: 'روبیکا' },
  { value: 'bale', label: 'بله' },
];

export default function PaymentSettingsTab() {
  const [cards, setCards] = useState<Card[]>([]);
  const [contact, setContact] = useState<Contact>({ socialNetwork: 'telegram', socialId: '', displayName: '' });
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/payment')
      .then((res) => {
        if (res.data.success) {
          const s = res.data.settings;
          setCards(s.cards || []);
          setContact(s.contact || { socialNetwork: 'telegram', socialId: '', displayName: '' });
          setPlans(s.plans || []);
        }
      })
      .catch((e) => toast.error(e.response?.data?.message || 'خطا در دریافت تنظیمات'))
      .finally(() => setLoading(false));
  }, []);

  const addCard = () => setCards([...cards, { cardNumber: '', shebaNumber: '', ownerName: '', bankName: '', enabled: true }]);
  const removeCard = (i: number) => setCards(cards.filter((_, idx) => idx !== i));
  const updateCard = (i: number, patch: Partial<Card>) => setCards(cards.map((c, idx) => idx === i ? { ...c, ...patch } : c));
  const updatePlan = (key: string, patch: Partial<Plan>) => setPlans(plans.map((p) => p.key === key ? { ...p, ...patch } : p));

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.put('/payment', { cards, contact, plans });
      if (res.data.success) toast.success(res.data.message);
      else toast.error(res.data.message);
    } catch (e: any) {
      toast.error(e.response?.data?.message || 'خطا در ذخیره تنظیمات');
    } finally { setSaving(false); }
  };

  if (loading) {
    return (
      <div className="py-16 text-center space-y-3">
        <RefreshCw className="h-7 w-7 mx-auto animate-spin text-amber-500" />
        <p className="text-sm text-slate-400">در حال بارگذاری تنظیمات پرداخت...</p>
      </div>
    );
  }

  const inputCls = 'w-full rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-white/10 px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-amber-500 transition-colors';

  return (
    <div className="space-y-6">
      {/* کارت‌های بانکی */}
      <div className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
            <CreditCard className="h-5 w-5 text-amber-500" /> کارت‌های بانکی
          </h3>
          <button onClick={addCard} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 text-sm font-bold cursor-pointer hover:bg-amber-500/20 transition-colors">
            <Plus className="h-4 w-4" /> افزودن کارت
          </button>
        </div>

        {cards.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">کارتی ثبت نشده است؛ اولین کارت را اضافه کنید.</p>}

        <div className="space-y-3">
          {cards.map((c, i) => (
            <div key={i} className="sub-pop rounded-xl border border-slate-200 dark:border-white/10 p-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="relative">
                <CreditCard className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input dir="ltr" placeholder="شماره کارت (۱۶ رقم)" value={c.cardNumber} onChange={(e) => updateCard(i, { cardNumber: e.target.value })} className={`${inputCls} pr-9 text-right`} />
              </div>
              <div className="relative">
                <Landmark className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input dir="ltr" placeholder="شماره شبا (IR...)" value={c.shebaNumber} onChange={(e) => updateCard(i, { shebaNumber: e.target.value })} className={`${inputCls} pr-9 text-right`} />
              </div>
              <input placeholder="نام صاحب حساب" value={c.ownerName} onChange={(e) => updateCard(i, { ownerName: e.target.value })} className={inputCls} />
              <input placeholder="نام بانک" value={c.bankName} onChange={(e) => updateCard(i, { bankName: e.target.value })} className={inputCls} />
              <div className="md:col-span-2 flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={c.enabled} onChange={(e) => updateCard(i, { enabled: e.target.checked })} className="accent-amber-500 h-4 w-4" />
                  نمایش به کاربران در صفحه تهیه اشتراک
                </label>
                <button onClick={() => removeCard(i)} className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 cursor-pointer" title="حذف کارت">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* مسئول فعال‌سازی */}
      <div className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-5" style={{ animationDelay: '0.08s' }}>
        <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-4">
          <MessageCircle className="h-5 w-5 text-cyan-500" /> مسئول فعال‌سازی حساب‌ها
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <select value={contact.socialNetwork} onChange={(e) => setContact({ ...contact, socialNetwork: e.target.value })} className={inputCls}>
            {NETWORKS.map((n) => <option key={n.value} value={n.value}>{n.label}</option>)}
          </select>
          <input dir="ltr" placeholder="آیدی (مثلاً @admin_support)" value={contact.socialId} onChange={(e) => setContact({ ...contact, socialId: e.target.value })} className={`${inputCls} text-right`} />
          <input placeholder="نام نمایشی (اختیاری)" value={contact.displayName} onChange={(e) => setContact({ ...contact, displayName: e.target.value })} className={inputCls} />
        </div>
        <p className="mt-3 text-xs text-slate-500">این آیدی در صفحه تهیه اشتراک به کاربر نمایش داده می‌شود تا رسید پرداخت را ارسال کند.</p>
      </div>

      {/* قیمت پلن‌ها */}
      <div className="sub-rise rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-5" style={{ animationDelay: '0.16s' }}>
        <h3 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white mb-4">
          <Tag className="h-5 w-5 text-rose-500" /> عنوان و قیمت پلن‌ها (تومان)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {plans.map((p) => (
            <div key={p.key} className="rounded-xl border border-slate-200 dark:border-white/10 p-3 space-y-2">
              <input value={p.title} onChange={(e) => updatePlan(p.key, { title: e.target.value })} className={inputCls} />
              <input type="number" min={0} value={p.price} onChange={(e) => updatePlan(p.key, { price: Number(e.target.value) })} className={inputCls} />
              <p className="text-xs text-slate-400">{p.months} ماه • کلید: <span className="font-mono">{p.key}</span></p>
            </div>
          ))}
        </div>
      </div>

      <button onClick={save} disabled={saving}
        className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-l from-amber-500 to-rose-600 text-white font-black shadow-lg shadow-amber-500/25 hover:brightness-110 active:translate-y-0.5 disabled:opacity-60 cursor-pointer border-b-4 border-b-rose-900 transition-all">
        <Save className="h-4 w-4" /> {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات پرداخت'}
      </button>
    </div>
  );
}