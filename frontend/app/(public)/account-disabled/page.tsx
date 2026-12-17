'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/services/api';
import { ShieldAlert, Crown, LogIn, Home, MessageCircle, Copy } from 'lucide-react';
import { toast } from 'sonner';
import '../subscription.css';

export default function AccountDisabledPage() {
  const router = useRouter();
  const [year, setYear] = useState('');
  const [contactId, setContactId] = useState('');

  useEffect(() => {
    setYear(new Date().getFullYear().toString());
    api.get('/payment/public')
      .then((r) => { if (r.data.success) setContactId(r.data.contact?.socialId || ''); })
      .catch(() => {});
  }, []);

  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth-change'));
    router.push('/login');
  };

  return (
    <div dir="rtl" className="relative min-h-screen bg-[#f6f4ef] dark:bg-[#070b14] flex items-center justify-center p-4 overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div className="sub-drift absolute -top-20 right-1/3 h-80 w-80 rounded-full bg-rose-500/15 blur-[110px]" />
        <div className="sub-drift absolute bottom-0 left-1/4 h-80 w-80 rounded-full bg-amber-400/15 blur-[110px]" style={{ animationDelay: '-7s' }} />
        <div className="sub-grain absolute inset-0 opacity-[0.05]" />
      </div>

      <div className="sub-rise relative w-full max-w-md rounded-3xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-[#0b1220]/90 backdrop-blur-xl shadow-2xl overflow-hidden border-b-4 border-b-rose-500/60">
        <div className="relative bg-gradient-to-br from-rose-500 to-amber-500 p-8 text-white text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-black">حساب کاربری غیرفعال</h1>
          <p className="mt-2 text-sm text-rose-50">حساب شما غیرفعال است یا اشتراک شما به پایان رسیده است.</p>
        </div>
        <div className="road-line h-[3px] w-full opacity-70" />

        <div className="p-6 space-y-4">
          <ul className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
            <li className="flex gap-2"><span className="text-rose-500">•</span>پایان مدت اشتراک قبلی</li>
            <li className="flex gap-2"><span className="text-rose-500">•</span>غیرفعال‌سازی توسط مدیر سیستم</li>
            <li className="flex gap-2"><span className="text-rose-500">•</span>تعلیق موقت به دلیل بررسی حساب</li>
          </ul>

          <Link href="/subscribe" className="flex items-center justify-center gap-2 px-4 py-3.5 rounded-2xl bg-gradient-to-l from-amber-500 to-rose-500 text-white font-black shadow-lg shadow-amber-500/25 hover:brightness-110 border-b-4 border-b-amber-800">
            <Crown className="h-5 w-5" />تهیه اشتراک و فعال‌سازی
          </Link>

          {contactId && (
            <button
              onClick={async () => { try { await navigator.clipboard.writeText(contactId); toast.success('آیدی پشتیبانی کپی شد'); } catch { toast.error('کپی ناموفق بود'); } }}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-400/30 text-sm font-bold cursor-pointer"
            >
              <MessageCircle className="h-4 w-4" />پشتیبانی: <span dir="ltr" className="font-mono">{contactId}</span><Copy className="h-3.5 w-3.5" />
            </button>
          )}

          <div className="grid grid-cols-2 gap-3">
            <button onClick={logout} className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-sm font-bold cursor-pointer hover:bg-slate-200 dark:hover:bg-white/10">
              <LogIn className="h-4 w-4" />ورود مجدد
            </button>
            <Link href="/" className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-white/10">
              <Home className="h-4 w-4" />خانه
            </Link>
          </div>
        </div>
        <p className="pb-5 text-center text-[11px] text-slate-500">© {year} سامانه بارنامه شهری</p>
      </div>
    </div>
  );
}