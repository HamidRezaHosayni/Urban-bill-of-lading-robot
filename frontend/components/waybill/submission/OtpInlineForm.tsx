'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity, Bot, Copy, Database, Hash, KeyRound, Loader2, RefreshCw, Send,
  ServerCog, ShieldAlert, Stethoscope, Unlock, Wrench, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { Driver, OtpDiagnose } from '../types';
import { cn, faDateTime, formatCountdown, msLeft } from '../utils';

const WINDOW_MS = 5 * 60000;

const scrollCls =
  'drv-scroll overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#0d9488_#0f172a] ' +
  '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-slate-900/60 ' +
  '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal-600 ' +
  '[&::-webkit-scrollbar-thumb:hover]:bg-teal-400';

function MiniCountdown({ iso }: { iso?: string | null }) {
  const [ms, setMs] = useState(() => msLeft(iso));
  useEffect(() => {
    setMs(msLeft(iso));
    if (!iso) return;
    const t = setInterval(() => setMs(msLeft(iso)), 1000);
    return () => clearInterval(t);
  }, [iso]);
  if (!iso) return null;
  return <span className="font-mono tabular-nums">{ms > 0 ? formatCountdown(ms) : '۰:۰۰'}</span>;
}

function DiagRow({ label, value, tone }: { label: string; value: React.ReactNode; tone?: 'ok' | 'warn' | 'bad' }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0 dark:border-white/5">
      <span className="text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
      <span className={cn('text-left font-mono text-[11px] font-bold tabular-nums',
        tone === 'ok' && 'text-emerald-600 dark:text-emerald-400',
        tone === 'warn' && 'text-amber-600 dark:text-amber-400',
        tone === 'bad' && 'text-rose-600 dark:text-rose-400',
        !tone && 'text-slate-800 dark:text-slate-100')}>{value}</span>
    </div>
  );
}

function DiagCard({ icon: Icon, title, children }: { icon: typeof Activity; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-slate-950/60">
      <h4 className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-teal-700 dark:text-teal-300">
        <Icon className="h-3.5 w-3.5" />{title}
      </h4>
      {children}
    </section>
  );
}

function DiagnosticsModal({ driverId, onClose }: { driverId: string; onClose: () => void }) {
  const [data, setData] = useState<OtpDiagnose | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setData((await api.get(`/otp/diagnose/${driverId}`)).data); }
    catch (e: any) { toast.error(e?.response?.data?.message || 'عیب‌یابی ممکن نشد.'); }
    finally { setLoading(false); }
  }, [driverId]);

  useEffect(() => { load(); }, [load]);

  const act = async (kind: 'repair' | 'unlock' | 'test-panel') => {
    setBusy(kind);
    try {
      if (kind === 'test-panel') {
        const r = await api.post('/otp/test-panel', {});
        toast.success(`${r.data?.count ?? 0} پیامک دریافت، ${r.data?.added ?? 0} جدید ذخیره شد.`);
      } else {
        const r = await api.post(`/otp/${kind}/${driverId}`, {});
        toast.success(r.data?.message || 'انجام شد.');
      }
      await load();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'عملیات ناموفق بود.'); }
    finally { setBusy(null); }
  };

  const copyAll = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2)); toast.success('گزارش کپی شد.'); }
    catch { toast.error('کپی ممکن نشد.'); }
  };

  const d = data?.driver;
  const rec = data?.session?.record;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={onClose}>
      <div className={cn('flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-teal-300/40 bg-slate-50 shadow-2xl shadow-teal-950/40 dark:border-teal-500/25 dark:bg-slate-900', scrollCls)}
        onClick={(e) => e.stopPropagation()}>
        <header className="flex items-center justify-between gap-3 border-b border-teal-200/60 bg-gradient-to-l from-teal-500/15 via-cyan-500/10 to-transparent px-4 py-3 dark:border-teal-500/20">
          <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500 to-cyan-600 text-white shadow-md">
              <Stethoscope className="h-4 w-4" />
            </span>
            عیب‌یابی OTP
          </span>
          <span className="flex items-center gap-1.5">
            <button type="button" onClick={copyAll} title="کپی گزارش" className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-teal-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"><Copy className="h-4 w-4" /></button>
            <button type="button" onClick={load} title="بارگذاری مجدد" className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-teal-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"><RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} /></button>
            <button type="button" onClick={onClose} title="بستن" className="cursor-pointer rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:text-rose-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300"><X className="h-4 w-4" /></button>
          </span>
        </header>

        {loading && !data ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-teal-500" />در حال گردآوری گزارش…
          </div>
        ) : !data ? (
          <p className="py-16 text-center text-sm text-rose-500">گزارشی دریافت نشد.</p>
        ) : (
          <div className={cn('space-y-3 p-4', scrollCls)}>
            <div className="grid gap-3 md:grid-cols-2">
              <DiagCard icon={KeyRound} title="وضعیت راننده">
                <DiagRow label="وضعیت" value={d?.botStatus ?? '—'} tone={d?.botStatus === 'success' ? 'ok' : d?.botStatus === 'blocked' ? 'bad' : undefined} />
                <DiagRow label="فعال" value={d?.isActive ? 'بله' : 'خیر'} tone={d?.isActive ? 'ok' : 'bad'} />
                <DiagRow label="شناسه سند" value={d?.documentId ?? '—'} />
                <DiagRow label="شماره نرمال‌شده" value={d?.normalizedMobile ?? '—'} />
                <DiagRow label="کد شناسایی‌شده" value={d?.otpDetectedCode ?? '—'} tone={d?.otpDetectedCode ? 'ok' : undefined} />
                <DiagRow label="قفل تلاش" value={d?.otpSubmittedDocId ? 'بسته' : 'باز'} tone={d?.otpSubmittedDocId ? 'warn' : 'ok'} />
                <DiagRow label="مهلت" value={d?.otpExpiresAt ? faDateTime(d.otpExpiresAt) : '—'} />
                <DiagRow label="آخرین خطا" value={d?.lastError ?? '—'} tone={d?.lastError ? 'bad' : undefined} />
              </DiagCard>

              <DiagCard icon={ServerCog} title="نشست Redis">
                {rec ? (
                  <>
                    <DiagRow label="وضعیت رکورد" value={rec.status} tone={rec.status === 'pending_otp' ? 'ok' : 'warn'} />
                    <DiagRow label="سند مطابق" value={String(rec.documentId) === String(d?.documentId) ? 'بله' : 'خیر'} tone={String(rec.documentId) === String(d?.documentId) ? 'ok' : 'bad'} />
                    <DiagRow label="کوکی نشست" value={rec.hasCookies ? `${rec.cookieCount} کوکی` : 'نیست'} tone={rec.hasCookies ? 'ok' : 'bad'} />
                    <DiagRow label="توکن CSRF" value={rec.hasCsrf ? 'موجود' : 'نیست'} tone={rec.hasCsrf ? 'ok' : 'bad'} />
                  </>
                ) : (
                  <p className="flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400">
                    <ShieldAlert className="h-3.5 w-3.5" />رکوردی در Redis نیست؛ ثبت اولیه باید تکرار شود.
                  </p>
                )}
                <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
                  {([['req', d?.counters?.req], ['بی‌پاسخ', d?.counters?.unfulfilled], ['اشتباه', d?.counters?.wrong]] as const).map(([l, v]) => (
                    <div key={l} className="rounded-lg border border-slate-200 bg-slate-50 py-1.5 dark:border-white/10 dark:bg-slate-900">
                      <div className="text-sm font-bold tabular-nums text-slate-800 dark:text-white">{v ?? 0}</div>
                      <div className="text-[10px] text-slate-500">{l}</div>
                    </div>
                  ))}
                </div>
              </DiagCard>
            </div>

            <DiagCard icon={Activity} title="تنظیمات واچر">
              <div className="grid grid-cols-2 gap-x-4 md:grid-cols-4">
                <DiagRow label="دریافت خودکار" value={data.settings.autoFetch ? 'روشن' : 'خاموش'} tone={data.settings.autoFetch ? 'ok' : 'warn'} />
                <DiagRow label="Provider" value={data.settings.provider} />
                <DiagRow label="فاصله بررسی" value={`${data.settings.pollSeconds}s`} />
                <DiagRow label="طول کد" value={data.settings.codeLength} />
                <DiagRow label="پنل تنظیم‌شده" value={data.settings.panelConfigured ? 'بله' : 'خیر'} tone={data.settings.panelConfigured ? 'ok' : 'bad'} />
                <DiagRow label="واچر" value={data.settings.watcherRunning ? 'در حال اجرا' : 'متوقف'} tone={data.settings.watcherRunning ? 'ok' : 'bad'} />
                <DiagRow label="چرخه‌ها" value={data.settings.tickCount} />
                <DiagRow label="تلورانس زمانی" value={`${data.settings.preToleranceSeconds}s`} />
              </div>
            </DiagCard>

            <DiagCard icon={Database} title={`پیامک‌های کاندید (${data.candidates.length})`}>
              {data.candidates.length === 0 ? (
                <p className="text-[11px] text-slate-500">پیامکی در بازهٔ این راننده ذخیره نشده است.</p>
              ) : (
                <div className={cn('max-h-48 space-y-1.5', scrollCls)}>
                  {data.candidates.map((c) => (
                    <div key={c.unicid} className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] dark:border-white/10 dark:bg-slate-900">
                      <span className="font-mono font-bold text-teal-700 dark:text-teal-300">{c.code ?? '—'}</span>
                      <span className="truncate text-slate-500">{c.text}</span>
                      <span className="shrink-0 text-slate-400">{faDateTime(c.at)}</span>
                      <span className={cn('shrink-0 rounded px-1.5 py-0.5 font-bold',
                        c.status === 'verified' ? 'bg-emerald-500/15 text-emerald-600' :
                        c.status === 'failed' ? 'bg-rose-500/15 text-rose-600' :
                        c.attempted ? 'bg-amber-500/15 text-amber-600' : 'bg-slate-500/15 text-slate-500')}>{c.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </DiagCard>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => act('test-panel')} disabled={busy !== null}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-300 bg-teal-500/10 px-3 py-2 text-[11px] font-bold text-teal-700 hover:bg-teal-500/20 disabled:opacity-50 dark:border-teal-500/30 dark:text-teal-300">
                {busy === 'test-panel' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}دریافت و ذخیرهٔ پیامک‌ها
              </button>
              <button type="button" onClick={() => act('unlock')} disabled={busy !== null}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-500/10 px-3 py-2 text-[11px] font-bold text-amber-700 hover:bg-amber-500/20 disabled:opacity-50 dark:border-amber-500/30 dark:text-amber-300">
                {busy === 'unlock' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wrench className="h-3.5 w-3.5" />}بازکردن قفل تلاش
              </button>
              <button type="button" onClick={() => act('repair')} disabled={busy !== null}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-300 bg-cyan-500/10 px-3 py-2 text-[11px] font-bold text-cyan-700 hover:bg-cyan-500/20 disabled:opacity-50 dark:border-cyan-500/30 dark:text-cyan-300">
                {busy === 'repair' ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldAlert className="h-3.5 w-3.5" />}ترمیم وضعیت از Redis
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function OtpInlineForm({ driver, onDone }: { driver: Driver; onDone?: () => void }) {
  const [code, setCode] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [polling, setPolling] = useState(false);
  const [diagOpen, setDiagOpen] = useState(false);
  const [, setTick] = useState(0);

  const verifying = driver.botStatus === 'verifying';
  const open = msLeft(driver.otpExpiresAt) > 0;

  useEffect(() => {
    if (!open && !verifying) return;
    const t = setInterval(() => setTick((v) => v + 1), 1000);
    return () => clearInterval(t);
  }, [open, verifying]);

  const auto = driver.otpDetectedCode || '';
  const locked = Boolean(driver.otpSubmittedDocId && driver.documentId && driver.otpSubmittedDocId === driver.documentId);

  useEffect(() => { if (auto && !touched) setCode(auto); }, [auto, touched]);
  const isAuto = !touched && Boolean(auto) && code === auto;

  const windowPct = useMemo(() => {
    if (!driver.otpRequestedAt || !driver.otpExpiresAt) return 0;
    const total = new Date(driver.otpExpiresAt).getTime() - new Date(driver.otpRequestedAt).getTime();
    return Math.max(0, Math.min(100, (msLeft(driver.otpExpiresAt) / (total || WINDOW_MS)) * 100));
  }, [driver.otpRequestedAt, driver.otpExpiresAt, verifying, code]);

  const finish = () => onDone?.();

  const send = async () => {
    if (!/^\d{4,8}$/.test(code)) { toast.error('کد باید ۴ تا ۸ رقم باشد.'); return; }
    setBusy(true);
    try {
      const res = await api.post(`/otp/verify/${driver._id}`, { code });
      toast.success(res.data?.message || 'بارنامه ثبت نهایی شد.');
      if (res.data?.trackingCode) toast.success(`کد رهگیری: ${res.data.trackingCode}`);
      setCode(''); setTouched(false); finish();
    } catch (e: any) {
      const d = e?.response?.data;
      toast.error(d?.message || 'اعتبارسنجی ناموفق بود.');
      if (d?.serverMessage) toast.error(`پیام سامانه: ${d.serverMessage}`);
      if (d?.deactivated) toast.warning(`راننده غیرفعال شد (خطا: ${d?.failureCount ?? '?'}/2).`);
      finish();
    } finally { setBusy(false); }
  };

  const poll = async () => {
    setPolling(true);
    try {
      const r = (await api.post('/otp/tick', {})).data?.result ?? {};
      if (r.skipped === 'auto_off') toast.warning('دریافت خودکار خاموش است.');
      else if (r.skipped === 'missing_config') toast.error('تنظیمات پنل پیامکی ناقص است.');
      else if (r.matched > 0) toast.success(`${r.matched} کد تطبیق شد.`);
      else toast.info('کد جدیدی یافت نشد.');
      finish();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'بررسی پنل ممکن نشد.'); }
    finally { setPolling(false); }
  };

  const unlock = async () => {
    try { await api.post(`/otp/unlock/${driver._id}`, {}); toast.success('قفل تلاش باز شد.'); finish(); }
    catch (e: any) { toast.error(e?.response?.data?.message || 'بازکردن قفل ممکن نشد.'); }
  };

  return (
    <>
      <div className="space-y-2 border-t border-teal-200/70 bg-gradient-to-l from-teal-50/80 via-cyan-50/40 to-transparent px-4 py-2.5 dark:border-teal-500/25 dark:from-teal-500/10 dark:via-cyan-500/5 dark:to-transparent">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px]">
          <span className="flex items-center gap-1.5 font-bold text-teal-800 dark:text-teal-200">
            {verifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <KeyRound className="h-3.5 w-3.5" />}
            {verifying ? 'در حال تأیید کد…' : 'کد پیامکی این راننده'}
          </span>
          <span className="flex items-center gap-1 text-teal-700/90 dark:text-teal-300/90">
            <Hash className="h-3 w-3" /><span dir="ltr" className="font-mono font-bold">{driver.documentId || '—'}</span>
          </span>

          <span className="rounded-md border border-amber-300/70 bg-amber-50 px-2 py-0.5 font-bold text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            مهلت: <MiniCountdown iso={driver.otpExpiresAt} />
          </span>
          <span className="rounded-md border border-rose-300/70 bg-rose-50 px-2 py-0.5 font-bold text-rose-800 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-200">
            خطا: {driver.otpFailureCount || 0}/2
          </span>

          {isAuto && <span className="flex items-center gap-1 rounded-md bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-700 dark:text-cyan-300"><Bot className="h-3 w-3" />شناسایی خودکار</span>}
          {locked && <span className="rounded-md bg-amber-500/15 px-2 py-0.5 font-bold text-amber-700 dark:text-amber-300">یک بار ارسال شده</span>}
          <button type="button" onClick={() => setDiagOpen(true)} title="عیب‌یابی کامل"
            className="mr-auto flex cursor-pointer items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 font-bold text-slate-500 hover:text-teal-600 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300">
            <Stethoscope className="h-3 w-3" />عیب‌یابی
          </button>
        </div>

        <div className="h-1 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div className="h-full rounded-full bg-gradient-to-l from-teal-400 to-cyan-500 transition-all duration-1000" style={{ width: `${windowPct}%` }} />
        </div>

        {!open && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            مهلت ۵ دقیقه تمام شده است؛ ارسال دستی همچنان ممکن است (بدون فیلتر زمانی).
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <input type="text" inputMode="numeric" dir="ltr" maxLength={8} value={code} placeholder="------"
            disabled={busy || verifying}
            onChange={(e) => { setTouched(true); setCode(e.target.value.replace(/\D/g, '')); }}
            onKeyDown={(e) => { if (e.key === 'Enter') send(); }}
            aria-label="کد پیامکی راننده"
            className={cn('w-28 rounded-lg border px-2.5 py-1.5 text-center font-mono text-base font-bold tracking-[0.25em] outline-none transition-colors disabled:opacity-60',
              isAuto ? 'border-cyan-400 bg-cyan-50 text-cyan-900 dark:border-cyan-500/40 dark:bg-cyan-500/10 dark:text-cyan-100'
                : 'border-slate-300 bg-white text-slate-900 focus:border-teal-500 dark:border-white/10 dark:bg-slate-950 dark:text-white')} />
          <button type="button" onClick={() => send()} disabled={busy || verifying || code.length < 4}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border-t border-teal-300/60 border-b-4 border-b-teal-800 bg-gradient-to-b from-teal-500 to-cyan-600 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-md transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 dark:border-b-teal-950">
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}ارسال کد
          </button>
          <button type="button" onClick={poll} disabled={polling || verifying}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-600 transition-colors hover:text-teal-600 disabled:opacity-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300">
            <RefreshCw className={cn('h-3.5 w-3.5', polling && 'animate-spin')} />بررسی پنل
          </button>
          {locked && (
            <button type="button" onClick={unlock}
              className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              <Unlock className="h-3.5 w-3.5" />بازکردن قفل
            </button>
          )}
          {isAuto && (
            <button type="button" onClick={() => { setTouched(true); setCode(''); }}
              className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-rose-600 hover:underline dark:text-slate-400">
              پاک‌کردن و ورود دستی
            </button>
          )}
        </div>
        

        {driver.lastError && <p className="text-[10px] leading-5 text-rose-600 dark:text-rose-400">{driver.lastError}</p>}
      </div>

      {diagOpen && <DiagnosticsModal driverId={driver._id} onClose={() => { setDiagOpen(false); finish(); }} />}
    </>
  );
}