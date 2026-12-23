'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, FolderPlus, Gauge, KeyRound,
  Power, PowerOff, RefreshCw, RotateCcw, Settings, Trash2, UserMinus, Users, X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { DriverGroup, OtpSettings } from '../types';
import { cn } from '../utils';

const panelScroll =
  'drv-scroll overflow-y-auto [scrollbar-width:thin] [scrollbar-color:#0d9488_transparent] ' +
  '[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-track]:bg-transparent ' +
  '[&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-teal-600/70 ' +
  '[&::-webkit-scrollbar-thumb:hover]:bg-teal-400';

const selectClass =
  'cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium ' +
  'text-slate-700 outline-none transition-colors focus:border-teal-500 disabled:cursor-not-allowed ' +
  'disabled:opacity-50 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200';

const inputClass =
  'rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none ' +
  'transition-colors dark:border-white/10 dark:bg-slate-950/70 dark:text-white';

// ───────── کامپوننت جدید: دو SettingRow در یک ردیف ─────────
function SettingRowGroup({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-px divide-y divide-slate-100 bg-slate-100 dark:divide-white/5 dark:bg-white/5 md:grid-cols-2 md:divide-x md:divide-y-0">
      {children}
    </div>
  );
}

function SettingRow({
  icon: Icon, iconTone, title, desc, children,
}: { icon: LucideIcon; iconTone: string; title: string; desc: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 bg-white px-4 py-3 transition-colors hover:bg-slate-50/60 dark:bg-slate-900/80 dark:hover:bg-slate-800/30">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconTone)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{title}</p>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{desc}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">{children}</div>
    </div>
  );
}

function CompactButton({
  tone, icon: Icon, label, onClick, disabled, loading, title,
}: {
  tone: 'emerald' | 'rose' | 'slate' | 'cyan' | 'amber' | 'teal';
  icon: LucideIcon; label: string; onClick: () => void;
  disabled?: boolean; loading?: boolean; title?: string;
}) {
  const tones = {
    emerald: 'border-emerald-300/70 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-300',
    rose: 'border-rose-300/70 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:border-rose-500/30 dark:text-rose-300',
    slate: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300',
    cyan: 'border-cyan-300/70 bg-cyan-500/10 text-cyan-700 hover:bg-cyan-500/20 dark:border-cyan-500/30 dark:text-cyan-300',
    amber: 'border-amber-300/70 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:border-amber-500/30 dark:text-amber-300',
    teal: 'border-teal-300/70 bg-teal-500/10 text-teal-700 hover:bg-teal-500/20 dark:border-teal-500/30 dark:text-teal-300',
  } as const;

  return (
    <button type="button" onClick={onClick} disabled={disabled || loading} title={title ?? label}
      className={cn('inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all hover:-translate-y-px active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0', tones[tone])}>
      {loading ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Icon className="h-3.5 w-3.5" />}
      {label}
    </button>
  );
}

function Pill({ tone, children }: { tone: 'ok' | 'warn' | 'bad' | 'idle'; children: React.ReactNode }) {
  const tones = {
    ok: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    warn: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    bad: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    idle: 'bg-slate-500/15 text-slate-600 dark:text-slate-300',
  } as const;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold tabular-nums', tones[tone])}>
      {children}
    </span>
  );
}

export default function SubmissionSettingsPanel({
  selectedIds, groups, onBulkActionDone, onClearSelection, onGroupsChanged,
}: {
  selectedIds: Set<string>;
  groups: DriverGroup[];
  onBulkActionDone: () => void;
  onClearSelection: () => void;
  onGroupsChanged: () => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const [assignTarget, setAssignTarget] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [unassignTarget, setUnassignTarget] = useState('');
  const [dailyLimitInput, setDailyLimitInput] = useState('');

  const [otp, setOtp] = useState<OtpSettings | null>(null);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [panelResult, setPanelResult] = useState<{ ok: boolean; count: number; added: number; reason: string | null } | null>(null);

  const count = selectedIds.size;
  const hasSelection = count > 0;
  const selectedGroupForAssign = groups.find((g) => g._id === assignTarget) ?? null;

  const loadOtp = useCallback(async () => {
    setOtpLoading(true);
    setOtpError(null);
    try { setOtp((await api.get('/otp/settings')).data?.settings ?? null); }
    catch (e: any) { setOtp(null); setOtpError(e?.response?.data?.message || 'خواندن تنظیمات واچر ممکن نشد.'); }
    finally { setOtpLoading(false); }
  }, []);

  useEffect(() => { if (isOpen && !otp && !otpLoading) loadOtp(); }, [isOpen, otp, otpLoading, loadOtp]);

  const patchOtp = async (body: Partial<Pick<OtpSettings, 'autoFetch' | 'provider'>>) => {
    setBusy('otp');
    try {
      const res = await api.post('/otp/settings', body);
      setOtp(res.data?.settings ?? null);
      toast.success('تنظیمات دریافت کد به‌روزرسانی شد.');
    } catch (e: any) { toast.error(e?.response?.data?.message || 'تغییر تنظیمات ممکن نشد.'); }
    finally { setBusy(null); }
  };

  const testPanel = async () => {
    setBusy('panel');
    setPanelResult(null);
    try {
      const r = await api.post('/otp/test-panel', {});
      const summary = {
        ok: Boolean(r.data?.success),
        count: Number(r.data?.count ?? 0),
        added: Number(r.data?.added ?? 0),
        reason: r.data?.reason ?? null,
      };
      setPanelResult(summary);
      if (summary.ok) toast.success(`${summary.count} پیامک دریافت، ${summary.added} پیامک جدید ذخیره شد.`);
      else toast.warning(`دریافت ناقص: ${summary.reason ?? 'نامشخص'}`);
    } catch (e: any) { toast.error(e?.response?.data?.message || 'تست پنل ممکن نشد.'); }
    finally { setBusy(null); }
  };

  const handleBulkToggle = async (isActive: boolean) => {
    if (!hasSelection) { toast.warning('ابتدا حداقل یک راننده را از لیست انتخاب کنید.'); return; }
    setBusy(isActive ? 'activate' : 'deactivate');
    try {
      const res = await api.post('/driver/bulk-toggle-active', { driverIds: Array.from(selectedIds), isActive });
      if (res.data?.success) { toast.success(res.data.message); onClearSelection(); onBulkActionDone(); }
      else toast.error(res.data?.message || 'عملیات ناموفق بود.');
    } catch (e: any) { toast.error(e?.response?.data?.message || 'خطا در تغییر وضعیت گروهی.'); }
    finally { setBusy(null); }
  };

  const handleAssign = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    setBusy('assign');
    try {
      let groupId = assignTarget;
      if (assignTarget === '__new__') {
        const name = newGroupName.trim();
        if (name.length < 2) { toast.error('نام گروه حداقل ۲ کاراکتر باشد.'); setBusy(null); return; }
        groupId = (await api.post('/driver-group', { name })).data?.group?._id;
      }
      if (!groupId) { toast.error('یک گروه انتخاب کنید یا نام گروه جدید را بنویسید.'); setBusy(null); return; }

      const d = (await api.post(`/driver-group/${groupId}/assign`, { driverIds: Array.from(selectedIds) })).data;
      if (d?.assigned > 0) toast.success(`${d.assigned} راننده به گروه «${d.groupName}» اضافه شد.`);
      if (d?.conflicts?.length) {
        toast.warning(`${d.conflicts.length} راننده عضو گروه دیگری هستند و جابه‌جا نشدند: ` +
          d.conflicts.map((c: any) => `${c.driverName} (${c.groupName})`).join('، '));
      }
      if (!d?.assigned && !d?.conflicts?.length) toast.error('هیچ راننده‌ای اضافه نشد.');

      onClearSelection(); setAssignTarget(''); setNewGroupName('');
      onGroupsChanged(); onBulkActionDone();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'خطا در گروه‌بندی راننده‌ها.'); }
    finally { setBusy(null); }
  };

  const handleUnassign = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    if (!unassignTarget) { toast.warning('یک گروه انتخاب کنید.'); return; }
    setBusy('unassign');
    try {
      const res = await api.post(`/driver-group/${unassignTarget}/unassign`, { driverIds: Array.from(selectedIds) });
      toast.success(res.data?.message || 'راننده‌ها از گروه خارج شدند.');
      onClearSelection(); setUnassignTarget(''); onGroupsChanged(); onBulkActionDone();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'خطا در خارج کردن از گروه.'); }
    finally { setBusy(null); }
  };

  const handleDeleteGroup = async () => {
    if (!selectedGroupForAssign) return;
    if (!window.confirm(`گروه «${selectedGroupForAssign.name}» با ${selectedGroupForAssign.memberCount} راننده حذف شود؟\nراننده‌ها حذف نمی‌شوند؛ فقط بدون گروه می‌مانند.`)) return;
    setBusy('deleteGroup');
    try {
      const res = await api.delete(`/driver-group/${selectedGroupForAssign._id}`);
      toast.success(res.data?.message || 'گروه حذف شد.');
      setAssignTarget(''); onGroupsChanged(); onBulkActionDone();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'حذف گروه ممکن نشد.'); }
    finally { setBusy(null); }
  };

  const handleResetStats = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    setBusy('reset');
    try {
      const res = await api.post('/driver/bulk-reset-stats', { driverIds: Array.from(selectedIds) });
      toast.success(res.data?.message || 'آمار صفر شد.');
      onClearSelection(); onBulkActionDone();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'خطا در صفر کردن آمار.'); }
    finally { setBusy(null); }
  };

  const handleSetDailyLimit = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    const limit = Number(dailyLimitInput);
    if (!Number.isFinite(limit) || limit < 0) { toast.error('یک عدد معتبر وارد کنید (۰ = بدون سقف).'); return; }
    setBusy('limit');
    try {
      const res = await api.post('/driver/bulk-set-daily-limit', { driverIds: Array.from(selectedIds), dailyLimit: Math.floor(limit) });
      toast.success(res.data?.message || 'سقف روزانه تنظیم شد.');
      onClearSelection(); setDailyLimitInput(''); onBulkActionDone();
    } catch (e: any) { toast.error(e?.response?.data?.message || 'خطا در تنظیم سقف روزانه.'); }
    finally { setBusy(null); }
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white shadow-sm dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
      <button type="button" onClick={() => setIsOpen((v) => !v)} aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
        <span className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-md">
            <Settings className="h-4 w-4" />
          </span>
          <span className="text-right">
            <span className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              تنظیمات ارسال بارنامه
              {hasSelection && (
                <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-cyan-700 dark:text-cyan-300">
                  {count} انتخاب شده
                </span>
              )}
              {otp && (
                <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-bold',
                  otp.watcherRunning ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300' : 'bg-rose-500/15 text-rose-700 dark:text-rose-300')}>
                  {otp.watcherRunning ? `واچر ${otp.pollSeconds}s` : 'واچر متوقف'}
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
              {isOpen ? 'برای بستن کلیک کنید' : 'مدیریت گروهی، گروه‌بندی، سقف روزانه و دریافت خودکار کد پیامکی'}
            </span>
          </span>
        </span>
        {isOpen ? <ChevronUp className="h-4 w-4 shrink-0 text-slate-400" /> : <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" />}
      </button>

      {isOpen && (
        <div className={cn('drv-fade max-h-[70vh] border-t border-slate-100 dark:border-white/5', panelScroll)}>
          <div className="divide-y divide-slate-100 dark:divide-white/5">

            {/* ردیف ۱: وضعیت راننده‌ها (تک‌ردیفه) */}
            <SettingRow icon={Users} iconTone="bg-cyan-500/12 text-cyan-700 dark:text-cyan-300"
              title={hasSelection ? `وضعیت ${count} راننده انتخاب‌شده` : 'وضعیت راننده‌ها'}
              desc="راننده‌های غیرفعال در صف ارسال خودکار و ارسال تکی شرکت داده نمی‌شوند.">
              <CompactButton tone="emerald" icon={Power} label="فعال کردن" onClick={() => handleBulkToggle(true)} disabled={!hasSelection} loading={busy === 'activate'} />
              <CompactButton tone="rose" icon={PowerOff} label="غیرفعال کردن" onClick={() => handleBulkToggle(false)} disabled={!hasSelection} loading={busy === 'deactivate'} />
              {hasSelection && <CompactButton tone="slate" icon={X} label="لغو انتخاب" onClick={onClearSelection} />}
            </SettingRow>

            {/* ردیف ۲: گروه‌بندی (جفت‌شده) */}
            <SettingRowGroup>
              <SettingRow icon={FolderPlus} iconTone="bg-violet-500/12 text-violet-700 dark:text-violet-300"
                title="افزودن به گروه"
                desc="هر راننده فقط عضو یک گروه است؛ راننده‌های عضو گروه دیگر جابه‌جا نمی‌شوند.">
                <select value={assignTarget} onChange={(e) => setAssignTarget(e.target.value)} className={selectClass} aria-label="انتخاب گروه">
                  <option value="">انتخاب گروه…</option>
                  {groups.map((g) => <option key={g._id} value={g._id}>{g.name} ({g.memberCount})</option>)}
                  <option value="__new__">+ گروه جدید…</option>
                </select>
                {assignTarget === '__new__' && (
                  <input type="text" value={newGroupName} onChange={(e) => setNewGroupName(e.target.value)}
                    placeholder="نام گروه جدید" maxLength={40} className={cn(inputClass, 'w-32 focus:border-violet-500')} />
                )}
                <CompactButton tone="cyan" icon={FolderPlus} label="افزودن به گروه" onClick={handleAssign}
                  disabled={!hasSelection || !assignTarget || (assignTarget === '__new__' && newGroupName.trim().length < 2)} loading={busy === 'assign'} />
                {selectedGroupForAssign && <CompactButton tone="rose" icon={Trash2} label="حذف گروه" onClick={handleDeleteGroup} loading={busy === 'deleteGroup'} />}
              </SettingRow>

              <SettingRow icon={UserMinus} iconTone="bg-amber-500/12 text-amber-700 dark:text-amber-300"
                title="خارج کردن از گروه"
                desc="راننده‌ها حذف نمی‌شوند؛ فقط از گروه خارج شده و بدون گروه می‌مانند.">
                <select value={unassignTarget} onChange={(e) => setUnassignTarget(e.target.value)} className={selectClass} aria-label="انتخاب گروه برای خروج">
                  <option value="">انتخاب گروه…</option>
                  {groups.map((g) => <option key={g._id} value={g._id}>{g.name} ({g.memberCount})</option>)}
                </select>
                <CompactButton tone="amber" icon={UserMinus} label="خارج کردن از گروه" onClick={handleUnassign} disabled={!hasSelection || !unassignTarget} loading={busy === 'unassign'} />
              </SettingRow>
            </SettingRowGroup>

            {/* ردیف ۳: آمار و سقف (جفت‌شده) */}
            <SettingRowGroup>
              <SettingRow icon={RotateCcw} iconTone="bg-slate-500/12 text-slate-700 dark:text-slate-300"
                title="صفر کردن آمار ارسال"
                desc="شمارنده‌های کل/موفق/ناموفق و «ارسال امروز» راننده‌های انتخاب‌شده صفر می‌شود.">
                <CompactButton tone="slate" icon={RotateCcw} label="صفر کردن آمار" onClick={handleResetStats} disabled={!hasSelection} loading={busy === 'reset'} />
              </SettingRow>

              <SettingRow icon={Gauge} iconTone="bg-amber-500/12 text-amber-700 dark:text-amber-300"
                title="سقف ارسال روزانه"
                desc="حداکثر تعداد ارسال ربات برای هر راننده در یک روز. پس از پر شدن، ربات تا فردا یا تا افزایش سقف متوقف می‌ماند. ۰ = بدون سقف.">
                <input type="number" min={0} max={100} value={dailyLimitInput} onChange={(e) => setDailyLimitInput(e.target.value)}
                  placeholder="مثلاً 3" className={cn(inputClass, 'w-20 focus:border-amber-500')} />
                <CompactButton tone="amber" icon={Gauge} label="اعمال سقف" onClick={handleSetDailyLimit} disabled={!hasSelection || dailyLimitInput === ''} loading={busy === 'limit'} />
              </SettingRow>
            </SettingRowGroup>

            {/* ردیف ۴: تنظیمات OTP (تک‌ردیفه) */}
            <SettingRow icon={KeyRound} iconTone="bg-teal-500/12 text-teal-700 dark:text-teal-300"
              title="دریافت و ارسال خودکار کد پیامکی"
              desc={
                otp
                  ? `واچر هر ${otp.pollSeconds} ثانیه و فقط وقتی راننده‌ای در انتظار کد است پنل پیامکی را بررسی می‌کند. کد پیدا‌شده بلافاصله ارسال می‌شود. طول کد: ${otp.codeLength} رقم.`
                  : otpError ? otpError : 'در حال خواندن تنظیمات واچر…'
              }>
              {otpLoading && !otp && <Pill tone="idle"><RefreshCw className="h-3 w-3 animate-spin" />در حال خواندن</Pill>}
              {otpError && !otp && <CompactButton tone="slate" icon={RefreshCw} label="تلاش مجدد" onClick={loadOtp} loading={otpLoading} />}

              {otp && (
                <>
                  <Pill tone={otp.watcherRunning ? 'ok' : 'bad'}>
                    {otp.watcherRunning ? `واچر فعال · ${otp.tickCount} چرخه` : 'واچر متوقف'}
                  </Pill>
                  <Pill tone={otp.panelConfigured ? 'ok' : 'bad'}>
                    {otp.panelConfigured ? `خط ${otp.panelLine}` : 'پنل تنظیم نشده'}
                  </Pill>

                  <select value={otp.provider} disabled={busy === 'otp'}
                    onChange={(e) => patchOtp({ provider: e.target.value as 'url' | 'soap' })}
                    className={selectClass} aria-label="روش دریافت پیامک">
                    <option value="url">URL / XML</option>
                    <option value="soap">SOAP</option>
                  </select>

                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200">
                    <input type="checkbox" checked={otp.autoFetch} disabled={busy === 'otp'}
                      onChange={(e) => patchOtp({ autoFetch: e.target.checked })}
                      className="h-4 w-4 cursor-pointer accent-teal-600" />
                    {otp.autoFetch ? 'دریافت خودکار روشن' : 'دریافت خودکار خاموش'}
                  </label>

                  <CompactButton tone="teal" icon={RefreshCw} label="تست پنل" onClick={testPanel} loading={busy === 'panel'} />
                  <CompactButton tone="slate" icon={RotateCcw} label="بازخوانی" onClick={loadOtp} loading={otpLoading} />
                </>
              )}
            </SettingRow>

            {panelResult && (
              <div className="px-4 py-3">
                <div className={cn('flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-[11px]',
                  panelResult.ok
                    ? 'border-teal-200 bg-teal-50/70 text-teal-800 dark:border-teal-500/25 dark:bg-teal-500/10 dark:text-teal-200'
                    : 'border-amber-200 bg-amber-50/70 text-amber-800 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-200')}>
                  {panelResult.ok ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
                  <span className="font-bold">نتیجهٔ آخرین تست پنل:</span>
                  <span className="tabular-nums">{panelResult.count} پیامک دریافت شد</span>
                  <span className="tabular-nums">· {panelResult.added} پیامک جدید ذخیره شد</span>
                  {panelResult.reason && <span className="font-mono">· {panelResult.reason}</span>}
                  <button type="button" onClick={() => setPanelResult(null)}
                    className="mr-auto cursor-pointer rounded p-1 opacity-70 transition-opacity hover:opacity-100" aria-label="بستن نتیجه">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}