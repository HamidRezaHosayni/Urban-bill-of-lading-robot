'use client';

import { useState } from 'react';
import { ChevronDown, ChevronUp, Power, PowerOff, Settings, Trash2, Users, X, UserMinus,RotateCcw, Gauge } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import type { DriverGroup } from '../types';
import { cn } from '../utils';

// ───────── ردیف تنظیمات (الگوی قابل توسعه) ─────────
function SettingRow({
  icon: Icon, iconTone, title, desc, children,
}: {
  icon: LucideIcon;
  iconTone: string;
  title: string;
  desc: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-2.5">
        <span className={cn('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg', iconTone)}>
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">{title}</p>
          <p className="mt-0.5 text-[11px] leading-5 text-slate-500 dark:text-slate-400">{desc}</p>
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:justify-end">{children}</div>
    </div>
  );
}

// ───────── دکمه کامپکت ─────────
function CompactButton({
  tone, icon: Icon, label, onClick, disabled, loading,
}: {
  tone: 'emerald' | 'rose' | 'slate' | 'cyan' | 'amber';
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const tones = {
    emerald: 'border-emerald-300/70 bg-emerald-500/10 text-emerald-700 hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-300',
    rose: 'border-rose-300/70 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 dark:border-rose-500/30 dark:text-rose-300',
    slate: 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-300',
    cyan: 'border-cyan-300/70 bg-cyan-500/10 text-cyan-700 hover:bg-cyan-500/20 dark:border-cyan-500/30 dark:text-cyan-300',
    amber: 'border-amber-300/70 bg-amber-500/10 text-amber-700 hover:bg-amber-500/20 dark:border-amber-500/30 dark:text-amber-300',
  } as const;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled || loading}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-all',
        'hover:-translate-y-px active:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0',
        tones[tone]
      )}
    >
      {loading ? (
        <svg className="h-3.5 w-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.3" />
          <path d="M12 2a10 10 0 0110 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
      ) : (
        <Icon className="h-3.5 w-3.5" />
      )}
      {label}
    </button>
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
  const [busy, setBusy] = useState<'activate' | 'deactivate' | 'assign' | 'unassign' | 'reset' | 'limit' | null>(null);

  const [assignTarget, setAssignTarget] = useState('');
  const [newGroupName, setNewGroupName] = useState('');
  const [unassignTarget, setUnassignTarget] = useState('');

  const count = selectedIds.size;
  const hasSelection = count > 0;
  const selectedGroupForAssign = groups.find((g) => g._id === assignTarget) ?? null;
  const selectedGroupForUnassign = groups.find((g) => g._id === unassignTarget) ?? null;
  const [dailyLimitInput, setDailyLimitInput] = useState('');


  // ───────── فعال/غیرفعال کردن گروهی ─────────
  const handleBulkToggle = async (isActive: boolean) => {
    if (!hasSelection) {
      toast.warning('ابتدا حداقل یک راننده را از لیست انتخاب کنید.');
      return;
    }
    setBusy(isActive ? 'activate' : 'deactivate');
    try {
      const res = await api.post('/driver/bulk-toggle-active', {
        driverIds: Array.from(selectedIds),
        isActive,
      });
      if (res.data.success) {
        toast.success(res.data.message);
        onClearSelection();
        onBulkActionDone();
      } else {
        toast.error(res.data.message || 'عملیات ناموفق بود.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در تغییر وضعیت گروهی.');
    } finally {
      setBusy(null);
    }
  };

  // ───────── افزودن به گروه ─────────
  const handleAssign = async () => {
    if (!hasSelection) {
      toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.');
      return;
    }

    setBusy('assign');
    try {
      let groupId = assignTarget;

      if (assignTarget === '__new__') {
        const name = newGroupName.trim();
        if (name.length < 2) {
          toast.error('نام گروه حداقل ۲ کاراکتر باشد.');
          setBusy(null);
          return;
        }
        const created = await api.post('/driver-group', { name });
        groupId = created.data.group._id;
      }

      if (!groupId) {
        toast.error('یک گروه انتخاب کنید یا نام گروه جدید را بنویسید.');
        setBusy(null);
        return;
      }

      const res = await api.post(`/driver-group/${groupId}/assign`, { driverIds: Array.from(selectedIds) });
      const d = res.data;

      if (d.assigned > 0) toast.success(`${d.assigned} راننده به گروه «${d.groupName}» اضافه شد.`);
      if (d.conflicts?.length) {
        toast.warning(
          `${d.conflicts.length} راننده عضو گروه دیگری هستند و جابه‌جا نشدند: ` +
          d.conflicts.map((c: any) => `${c.driverName} (گروه ${c.groupName})`).join('، ')
        );
      }
      if (d.assigned === 0 && !d.conflicts?.length) toast.error('هیچ راننده‌ای اضافه نشد.');

      onClearSelection();
      setAssignTarget('');
      setNewGroupName('');
      onGroupsChanged();
      onBulkActionDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در گروه‌بندی راننده‌ها.');
    } finally {
      setBusy(null);
    }
  };

  // ───────── خارج کردن از گروه ─────────
  const handleUnassign = async () => {
    if (!hasSelection) {
      toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.');
      return;
    }
    if (!unassignTarget) {
      toast.warning('یک گروه انتخاب کنید.');
      return;
    }

    setBusy('unassign');
    try {
      const res = await api.post(`/driver-group/${unassignTarget}/unassign`, {
        driverIds: Array.from(selectedIds),
      });
      if (res.data.success) {
        toast.success(res.data.message);
        onClearSelection();
        setUnassignTarget('');
        onGroupsChanged();
        onBulkActionDone();
      } else {
        toast.error(res.data.message || 'عملیات ناموفق بود.');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در خارج کردن از گروه.');
    } finally {
      setBusy(null);
    }
  };

  // ───────── حذف گروه ─────────
  const handleDeleteGroup = async () => {
    if (!selectedGroupForAssign) return;
    const ok = window.confirm(
      `گروه «${selectedGroupForAssign.name}» با ${selectedGroupForAssign.memberCount} راننده حذف شود؟\nراننده‌ها حذف نمی‌شوند، فقط بدون گروه می‌مانند.`
    );
    if (!ok) return;
    try {
      const res = await api.delete(`/driver-group/${selectedGroupForAssign._id}`);
      toast.success(res.data?.message || 'گروه حذف شد.');
      setAssignTarget('');
      onGroupsChanged();
      onBulkActionDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'حذف گروه ممکن نشد.');
    }
  };

  const handleResetStats = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    setBusy('reset');
    try {
      const res = await api.post('/driver/bulk-reset-stats', { driverIds: Array.from(selectedIds) });
      toast.success(res.data?.message || 'آمار صفر شد.');
      onClearSelection();
      onBulkActionDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در صفر کردن آمار.');
    } finally { setBusy(null); }
  };

  const handleSetDailyLimit = async () => {
    if (!hasSelection) { toast.warning('ابتدا راننده‌ها را از لیست انتخاب کنید.'); return; }
    const limit = Number(dailyLimitInput);
    if (!Number.isFinite(limit) || limit < 0) { toast.error('یک عدد معتبر وارد کنید (0 = بدون سقف).'); return; }
    setBusy('limit');
    try {
      const res = await api.post('/driver/bulk-set-daily-limit', {
        driverIds: Array.from(selectedIds),
        dailyLimit: Math.floor(limit),
      });
      toast.success(res.data?.message || 'سقف روزانه تنظیم شد.');
      onClearSelection();
      setDailyLimitInput('');
      onBulkActionDone();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در تنظیم سقف روزانه.');
    } finally { setBusy(null); }
  };  

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
      {/* هدر باریک */}
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        aria-expanded={isOpen}
        className="flex w-full cursor-pointer items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-600 to-slate-800 text-white shadow-md">
            <Settings className="h-4 w-4" />
          </span>
          <span className="text-right">
            <span className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              تنظیمات ارسال بارنامه
              {hasSelection && (
                <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 text-[10px] font-bold tabular-nums text-cyan-700 dark:text-cyan-300">
                  {count} انتخاب شده
                </span>
              )}
            </span>
            <span className="mt-0.5 block text-[11px] text-slate-500 dark:text-slate-400">
              {isOpen ? 'برای بستن کلیک کنید' : 'مدیریت گروهی، گروه‌بندی و پیکربندی ارسال'}
            </span>
          </span>
        </span>
        {isOpen ? <ChevronUp className="h-4 w-4 text-slate-400" /> : <ChevronDown className="h-4 w-4 text-slate-400" />}
      </button>

      {/* بدنه: لیست ردیف‌های تنظیمات */}
      {isOpen && (
        <div className="drv-fade divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/5 dark:border-white/5">
          {/* ردیف ۱: فعال/غیرفعال کردن */}
          <SettingRow
            icon={Users}
            iconTone="bg-cyan-500/12 text-cyan-700 dark:text-cyan-300"
            title={hasSelection ? `وضعیت ${count} راننده انتخاب‌شده` : 'وضعیت راننده‌ها'}
            desc="راننده‌های غیرفعال در صف ارسال خودکار و ارسال تکی شرکت داده نمی‌شوند."
          >
            <CompactButton tone="emerald" icon={Power} label="فعال کردن" onClick={() => handleBulkToggle(true)} disabled={!hasSelection} loading={busy === 'activate'} />
            <CompactButton tone="rose" icon={PowerOff} label="غیرفعال کردن" onClick={() => handleBulkToggle(false)} disabled={!hasSelection} loading={busy === 'deactivate'} />
            {hasSelection && <CompactButton tone="slate" icon={X} label="لغو انتخاب" onClick={onClearSelection} />}
          </SettingRow>

          {/* ردیف ۲: افزودن به گروه */}
          <SettingRow
            icon={Users}
            iconTone="bg-violet-500/12 text-violet-700 dark:text-violet-300"
            title="افزودن راننده‌های انتخاب‌شده به گروه"
            desc="هر راننده فقط عضو یک گروه است؛ راننده‌های عضو گروه دیگر جابه‌جا نمی‌شوند."
          >
            <select
              value={assignTarget}
              onChange={(e) => setAssignTarget(e.target.value)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 outline-none focus:border-violet-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200"
              aria-label="انتخاب گروه"
            >
              <option value="">انتخاب گروه…</option>
              {groups.map((g) => (
                <option key={g._id} value={g._id}>{g.name} ({g.memberCount})</option>
              ))}
              <option value="__new__">+ گروه جدید…</option>
            </select>

            {assignTarget === '__new__' && (
              <input
                type="text"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="نام گروه جدید"
                maxLength={40}
                className="w-32 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-violet-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
              />
            )}

            <CompactButton
              tone="cyan"
              icon={Users}
              label="افزودن به گروه"
              onClick={handleAssign}
              disabled={!hasSelection || !assignTarget || (assignTarget === '__new__' && newGroupName.trim().length < 2)}
              loading={busy === 'assign'}
            />

            {selectedGroupForAssign && (
              <CompactButton tone="rose" icon={Trash2} label="حذف گروه" onClick={handleDeleteGroup} />
            )}
          </SettingRow>

          {/* ردیف ۳: خارج کردن از گروه */}
          <SettingRow
            icon={UserMinus}
            iconTone="bg-amber-500/12 text-amber-700 dark:text-amber-300"
            title="خارج کردن راننده‌های انتخاب‌شده از گروه"
            desc="راننده‌ها حذف نمی‌شوند، فقط از گروه خارج می‌شوند و بدون گروه باقی می‌مانند."
          >
            <select
              value={unassignTarget}
              onChange={(e) => setUnassignTarget(e.target.value)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 outline-none focus:border-amber-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-slate-200"
              aria-label="انتخاب گروه برای خروج"
            >
              <option value="">انتخاب گروه…</option>
              {groups.map((g) => (
                <option key={g._id} value={g._id}>{g.name} ({g.memberCount})</option>
              ))}
            </select>

            <CompactButton
              tone="amber"
              icon={UserMinus}
              label="خارج کردن از گروه"
              onClick={handleUnassign}
              disabled={!hasSelection || !unassignTarget}
              loading={busy === 'unassign'}
            />
          </SettingRow>

          {/* ردیف ۴: صفر کردن آمار */}
          <SettingRow
            icon={RotateCcw}
            iconTone="bg-slate-500/12 text-slate-700 dark:text-slate-300"
            title="صفر کردن آمار ارسال"
            desc="شمارنده‌های کل/موفق/ناموفق و «ارسال امروز» راننده‌های انتخاب‌شده صفر می‌شود."
          >
            <CompactButton tone="slate" icon={RotateCcw} label="صفر کردن آمار"
              onClick={handleResetStats} disabled={!hasSelection} loading={busy === 'reset'} />
          </SettingRow>

          {/* ردیف ۵: سقف ارسال روزانه */}
          <SettingRow
            icon={Gauge}
            iconTone="bg-amber-500/12 text-amber-700 dark:text-amber-300"
            title="سقف ارسال روزانه"
            desc="حداکثر تعداد ارسال ربات برای هر راننده در یک روز. پس از پر شدن، ربات تا فردا یا تا افزایش سقف متوقف می‌ماند. 0 = بدون سقف."
          >
            <input
              type="number" min={0} max={100} value={dailyLimitInput}
              onChange={(e) => setDailyLimitInput(e.target.value)}
              placeholder="مثلاً 3"
              className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] outline-none focus:border-amber-500 dark:border-white/10 dark:bg-slate-950/70 dark:text-white"
            />
            <CompactButton tone="amber" icon={Gauge} label="اعمال سقف"
              onClick={handleSetDailyLimit} disabled={!hasSelection || dailyLimitInput === ''} loading={busy === 'limit'} />
          </SettingRow>

        </div>
      )}
    </div>
  );
}