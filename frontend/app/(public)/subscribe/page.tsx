'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api } from '@/services/api';
import { toast } from 'sonner';
import {
  Truck, Crown, Copy, Check, CreditCard, Landmark, MessageCircle, Send,
  ShieldCheck, Zap, Clock3, ChevronDown, Sparkles, BadgeCheck, RefreshCw, Home, LogIn, AlertTriangle,
} from 'lucide-react';
import '../subscription.css';

interface Plan { key: string; title: string; months: number; price: number; }
interface Card { cardNumber: string; shebaNumber: string; ownerName: string; bankName: string; }
interface Contact { socialNetwork: string; socialId: string; displayName: string; }

// ✅ پلن‌های پیش‌فرض: حتی اگر سرور در دسترس نباشد صفحه خالی نمی‌ماند
const FALLBACK_PLANS: Plan[] = [
  { key: '1m', title: 'اشتراک یک ماهه', months: 1, price: 150000 },
  { key: '2m', title: 'اشتراک دو ماهه', months: 2, price: 280000 },
  { key: '3m', title: 'اشتراک سه ماهه', months: 3, price: 390000 },
  { key: '1y', title: 'اشتراک یک ساله', months: 12, price: 1200000 },
];

const NETWORK_LABEL: Record<string, string> = {
  telegram: 'تلگرام', whatsapp: 'واتساپ', instagram: 'اینستاگرام',
  eitaa: 'ایتا', rubika: 'روبیکا', bale: 'بله',
};

const NETWORK_URL = (net: string, id: string) => {
  const clean = id.replace(/^@/, '').trim();
  switch (net) {
    case 'telegram': return `https://t.me/${clean}`;
    case 'whatsapp': return `https://wa.me/${clean.replace(/\D/g, '')}`;
    case 'instagram': return `https://instagram.com/${clean}`;
    case 'eitaa': return `https://eitaa.com/${clean}`;
    case 'rubika': return `https://rubika.ir/${clean}`;
    case 'bale': return `https://ble.ir/${clean}`;
    default: return '#';
  }
};

const PERKS: Record<string, string[]> = {
  '1m': ['ثبت خودکار بارنامه شهری', 'دریافت آنی کد رهگیری', 'پشتیبانی در ساعات کاری'],
  '2m': ['همه امکانات یک ماهه', 'اولویت در صف ارسال', 'صرفه‌جویی ۷٪ نسبت به ماهانه'],
  '3m': ['همه امکانات دو ماهه', 'پشتیبانی اختصاصی', 'صرفه‌جویی ۱۳٪ نسبت به ماهانه'],
  '1y': ['همه امکانات سه ماهه', '۲ ماه هدیه اضافه', 'اولویت ویژه پشتیبانی'],
};

const FAQ = [
  { q: 'پس از پرداخت چه اتفاقی می‌افتد؟', a: 'رسید را به آیدی پشتیبانی ارسال کنید؛ مدیر حساب شما را بررسی و فعال می‌کند. سپس با همان نام کاربری وارد پنل شوید.' },
  { q: 'اشتراک نامحدود چگونه تهیه می‌شود؟', a: 'اشتراک نامحدود فقط توسط مدیر سیستم و برای کاربران خاص ثبت می‌شود؛ برای درخواست آن به پشتیبانی پیام دهید.' },
  { q: 'با پایان اشتراک چه می‌شود؟', a: 'حساب به‌صورت خودکار غیرفعال می‌شود و می‌توانید از همین صفحه اشتراک جدید تهیه کنید؛ اطلاعات شما حذف نمی‌شود.' },
];

export default function SubscribePage() {
  const [plans, setPlans] = useState<Plan[]>(FALLBACK_PLANS);
  const [cards, setCards] = useState<Card[]>([]);
  const [contact, setContact] = useState<Contact | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [paidCopied, setPaidCopied] = useState(false);
  const [receiptSent, setReceiptSent] = useState(false);
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const panelRef = useRef<HTMLDivElement>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/payment/public');
      if (res.data.success) {
        if (Array.isArray(res.data.plans) && res.data.plans.length > 0) setPlans(res.data.plans);
        setCards(res.data.cards || []);
        setContact(res.data.contact || null);
        setOffline(false);
      } else {
        setOffline(true);
      }
    } catch {
      setOffline(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const selected = useMemo(() => plans.find((p) => p.key === selectedKey) || null, [plans, selectedKey]);

  const choose = (key: string) => {
    setSelectedKey(key);
    setReceiptSent(false);
    setTimeout(() => panelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  const copy = async (text: string, label: string, markPaid = false) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} کپی شد`);
      if (markPaid) setPaidCopied(true);
    } catch {
      toast.error('کپی ناموفق بود؛ دستی انتخاب کنید');
    }
  };

  const sendReceipt = () => {
    if (!contact?.socialId) return toast.error('آیدی پشتیبانی ثبت نشده است');
    window.open(NETWORK_URL(contact.socialNetwork, contact.socialId), '_blank', 'noopener');
    setReceiptSent(true);
    toast.success('صفحه پشتیبانی باز شد؛ رسید را ارسال کنید');
  };

  const fmtCard = (n: string) => n.replace(/(\d{4})(?=\d)/g, '$1 ');
  const step = receiptSent ? 3 : paidCopied ? 2 : selected ? 1 : 0;

  return (
    <div dir="rtl" className="relative min-h-screen bg-[#f6f4ef] dark:bg-[#070b14] text-slate-900 dark:text-slate-100 overflow-x-hidden">
      <div aria-hidden className="pointer-events-none fixed inset-0">
        <div className="sub-drift absolute -top-24 right-1/4 h-96 w-96 rounded-full bg-amber-400/20 dark:bg-amber-500/10 blur-[120px]" />
        <div className="sub-drift absolute bottom-0 left-1/5 h-96 w-96 rounded-full bg-cyan-400/20 dark:bg-cyan-500/10 blur-[120px]" style={{ animationDelay: '-6s' }} />
        <div className="sub-drift absolute top-1/3 left-1/2 h-72 w-72 rounded-full bg-rose-400/10 dark:bg-rose-500/10 blur-[110px]" style={{ animationDelay: '-11s' }} />
        <div className="sub-grain absolute inset-0 opacity-[0.05]" />
      </div>

      <header className="sticky top-0 z-40 backdrop-blur-xl bg-[#f6f4ef]/80 dark:bg-[#070b14]/80 border-b border-slate-200/80 dark:border-white/10">
        <div className="mx-auto max-w-6xl px-4 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 font-black text-lg">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 text-white shadow-lg shadow-amber-500/30">
              <Truck className="h-5 w-5" />
            </span>
            بارنامه شهری
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <Link href="/" className="hidden sm:flex items-center gap-1 px-3 py-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/5"><Home className="h-4 w-4" />خانه</Link>
            <Link href="/login" className="flex items-center gap-1 px-3 py-2 rounded-lg hover:bg-slate-200/60 dark:hover:bg-white/5"><LogIn className="h-4 w-4" />ورود</Link>
            <span className="px-3 py-2 rounded-lg bg-amber-400/15 text-amber-600 dark:text-amber-400 font-bold flex items-center gap-1"><Crown className="h-4 w-4" />تهیه اشتراک</span>
          </nav>
        </div>
        <div className="road-line h-[3px] w-full opacity-70" />
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 space-y-10">
        <section className="sub-rise text-center space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-xs font-bold border border-emerald-500/20">
            <BadgeCheck className="h-4 w-4" /> فعال‌سازی دستی توسط مدیر، بدون درگاه واسط
          </span>
          <h1 className="text-3xl sm:text-5xl font-black leading-tight">
            اشتراک خود را انتخاب کنید،
            <span className="block bg-gradient-to-l from-amber-500 via-rose-500 to-cyan-500 bg-clip-text text-transparent">بارنامه‌ها خودکار ثبت شوند</span>
          </h1>
          <p className="max-w-2xl mx-auto text-sm sm:text-base text-slate-600 dark:text-slate-400">
            یک پلن انتخاب کنید، مبلغ را کارت‌به‌کارت کنید و رسید را برای پشتیبانی بفرستید. حساب شما بلافاصله پس از تأیید فعال می‌شود.
          </p>
          <div className="flex flex-wrap justify-center gap-3 text-xs text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1"><ShieldCheck className="h-4 w-4 text-emerald-500" />پرداخت امن کارت‌به‌کارت</span>
            <span className="flex items-center gap-1"><Zap className="h-4 w-4 text-amber-500" />فعال‌سازی سریع</span>
            <span className="flex items-center gap-1"><Clock3 className="h-4 w-4 text-cyan-500" />پشتیبانی همه‌روزه</span>
          </div>
        </section>

        {offline && (
          <div className="sub-pop rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 text-sm text-amber-700 dark:text-amber-300">
            <span className="flex items-center gap-2"><AlertTriangle className="h-4 w-4" />اتصال به سرور برقرار نشد؛ پلن‌های پیش‌فرض نمایش داده می‌شود.</span>
            <button onClick={load} className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-white text-xs font-bold cursor-pointer">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />تلاش مجدد
            </button>
          </div>
        )}

        <section className="sub-rise grid grid-cols-3 gap-2 sm:gap-4" style={{ animationDelay: '0.1s' }}>
          {[
            { n: 1, t: 'انتخاب پلن', d: 'یکی از کارت‌های زیر' },
            { n: 2, t: 'پرداخت مبلغ', d: 'کارت‌به‌کارت / شبا' },
            { n: 3, t: 'ارسال رسید', d: 'به آیدی پشتیبانی' },
          ].map((s) => (
            <div key={s.n} className={`rounded-2xl border p-3 sm:p-4 text-center transition-colors ${step >= s.n ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5'}`}>
              <div className={`mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full font-black text-sm ${step >= s.n ? 'bg-emerald-500 text-white' : 'bg-slate-200 dark:bg-white/10 text-slate-500'}`}>
                {step > s.n ? <Check className="h-4 w-4" /> : s.n}
              </div>
              <p className="text-sm font-bold">{s.t}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{s.d}</p>
            </div>
          ))}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
          <section className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {plans.map((p, i) => {
              const active = selectedKey === p.key;
              return (
                <button
                  key={p.key}
                  onClick={() => choose(p.key)}
                  style={{ animationDelay: `${0.15 + i * 0.08}s` }}
                  className={`sub-rise text-right rounded-3xl border p-5 transition-all duration-200 hover:-translate-y-1 cursor-pointer border-b-4 ${
                    active
                      ? 'border-amber-400 border-b-amber-600 bg-gradient-to-b from-amber-50 to-white dark:from-amber-500/15 dark:to-white/5 ring-2 ring-amber-400/40 shadow-xl shadow-amber-500/20'
                      : 'border-slate-200 dark:border-white/10 border-b-slate-300 dark:border-b-black/60 bg-white/80 dark:bg-white/5 shadow-lg shadow-slate-900/5'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`flex h-11 w-11 items-center justify-center rounded-2xl text-white shadow-lg ${p.key === '1y' ? 'bg-gradient-to-br from-rose-500 to-amber-500 shadow-rose-500/30' : 'bg-gradient-to-br from-cyan-500 to-blue-600 shadow-cyan-500/30'}`}>
                      {p.key === '1y' ? <Crown className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
                    </span>
                    {p.key === '1y' && <span className="text-[10px] font-black px-2 py-1 rounded-full bg-rose-500/15 text-rose-500 border border-rose-500/30">۲ ماه هدیه</span>}
                    {active && <span className="text-[10px] font-black px-2 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 flex items-center gap-1"><Check className="h-3 w-3" />انتخاب شد</span>}
                  </div>
                  <h3 className="font-black text-lg">{p.title}</h3>
                  <p className="mt-1 text-2xl font-black text-amber-600 dark:text-amber-400">
                    {p.price.toLocaleString('fa-IR')}
                    <span className="text-xs font-bold text-slate-500 mr-1">تومان</span>
                  </p>
                  <ul className="mt-3 space-y-1.5">
                    {(PERKS[p.key] || []).map((f) => (
                      <li key={f} className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <Check className="h-3.5 w-3.5 text-emerald-500 shrink-0" />{f}
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </section>

          <aside ref={panelRef} className="lg:sticky lg:top-24 rounded-3xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0b1220]/90 backdrop-blur-xl shadow-2xl shadow-slate-900/10 overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-white/10 bg-gradient-to-l from-amber-400/10 to-cyan-400/10">
              <h2 className="font-black flex items-center gap-2"><CreditCard className="h-5 w-5 text-amber-500" />اطلاعات پرداخت</h2>
              {selected ? (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {selected.title} — <span className="font-black text-amber-600 dark:text-amber-400">{selected.price.toLocaleString('fa-IR')} تومان</span>
                </p>
              ) : (
                <p className="mt-1 text-xs text-slate-500">ابتدا یک پلن را از کارت‌های روبه‌رو انتخاب کنید.</p>
              )}
            </div>

            <div className="sub-scroll p-5 space-y-4 max-h-[60vh] overflow-y-auto">
              {!selected ? (
                <p className="text-sm text-slate-500 text-center py-8">با انتخاب پلن، شماره کارت‌ها و آیدی پشتیبانی اینجا نمایش داده می‌شود.</p>
              ) : (
                <>
                  {cards.length === 0 && (
                    <p className="text-sm text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-4 text-center">
                      {offline ? 'اطلاعات کارت از سرور دریافت نشد؛ پس از اتصال مجدد نمایش داده می‌شود.' : 'هنوز کارتی ثبت نشده؛ به پشتیبانی پیام دهید.'}
                    </p>
                  )}
                  {cards.map((c, i) => (
                    <div key={i} className="sub-pop rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span dir="ltr" className="font-mono font-black text-sm flex items-center gap-2"><CreditCard className="h-4 w-4 text-cyan-500" />{fmtCard(c.cardNumber)}</span>
                        <button onClick={() => copy(c.cardNumber, 'شماره کارت', true)} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer" title="کپی شماره کارت"><Copy className="h-4 w-4 text-slate-500" /></button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span dir="ltr" className="font-mono text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-2"><Landmark className="h-4 w-4 text-emerald-500" />{c.shebaNumber}</span>
                        <button onClick={() => copy(c.shebaNumber, 'شماره شبا', true)} className="p-2 rounded-lg hover:bg-slate-200 dark:hover:bg-white/10 cursor-pointer" title="کپی شبا"><Copy className="h-4 w-4 text-slate-500" /></button>
                      </div>
                      {(c.ownerName || c.bankName) && <p className="text-[11px] text-slate-500">{c.ownerName}{c.bankName ? ` — ${c.bankName}` : ''}</p>}
                    </div>
                  ))}

                  {contact?.socialId ? (
                    <div className="sub-pop rounded-2xl border border-cyan-400/30 bg-cyan-400/10 p-4 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <MessageCircle className="h-5 w-5 text-cyan-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">{NETWORK_LABEL[contact.socialNetwork] || contact.socialNetwork}{contact.displayName ? ` — ${contact.displayName}` : ''}</p>
                          <p dir="ltr" className="font-mono font-bold text-sm truncate">{contact.socialId}</p>
                        </div>
                      </div>
                      <button onClick={() => copy(contact.socialId, 'آیدی پشتیبانی')} className="p-2 rounded-lg hover:bg-cyan-400/20 cursor-pointer"><Copy className="h-4 w-4 text-cyan-600 dark:text-cyan-400" /></button>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 rounded-xl border border-dashed border-slate-300 dark:border-white/15 p-3 text-center">آیدی پشتیبانی هنوز ثبت نشده است.</p>
                  )}

                  <button
                    onClick={sendReceipt}
                    disabled={!contact?.socialId}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-gradient-to-l from-emerald-500 to-cyan-600 text-white font-black shadow-lg shadow-emerald-500/25 hover:brightness-110 active:translate-y-0.5 disabled:opacity-50 cursor-pointer border-b-4 border-b-emerald-800"
                  >
                    <Send className="h-4 w-4" />ارسال رسید به پشتیبانی
                  </button>

                  {receiptSent && (
                    <div className="sub-pop rounded-2xl border border-emerald-400/40 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300 flex gap-2">
                      <BadgeCheck className="h-5 w-5 shrink-0" />
                      رسید را در صفحه بازشده ارسال کنید. پس از تأیید مدیر، حساب شما فعال می‌شود و می‌توانید وارد پنل شوید.
                    </div>
                  )}
                </>
              )}
            </div>
          </aside>
        </div>

        <section className="sub-rise rounded-3xl border border-slate-200 dark:border-white/10 bg-white/80 dark:bg-white/5 p-6 space-y-3" style={{ animationDelay: '0.3s' }}>
          <h2 className="font-black text-lg flex items-center gap-2"><MessageCircle className="h-5 w-5 text-cyan-500" />سوالات متداول</h2>
          {FAQ.map((f, i) => (
            <div key={i} className="rounded-2xl border border-slate-200 dark:border-white/10 overflow-hidden">
              <button onClick={() => setFaqOpen(faqOpen === i ? null : i)} className="w-full flex items-center justify-between p-4 text-sm font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-white/5">
                {f.q}
                <ChevronDown className={`h-4 w-4 transition-transform ${faqOpen === i ? 'rotate-180' : ''}`} />
              </button>
              {faqOpen === i && <p className="sub-pop px-4 pb-4 text-sm text-slate-600 dark:text-slate-300">{f.a}</p>}
            </div>
          ))}
        </section>
      </main>

      <footer className="relative z-10 border-t border-slate-200 dark:border-white/10 py-6 text-center text-xs text-slate-500">
        سامانه هوشمند بارنامه شهری — پرداخت کارت‌به‌کارت، فعال‌سازی توسط مدیر
      </footer>
    </div>
  );
}