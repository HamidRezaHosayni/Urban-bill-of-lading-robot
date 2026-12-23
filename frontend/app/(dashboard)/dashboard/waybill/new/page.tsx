'use client';

import { useCallback, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, PenTool, Plus, Send, Truck, X } from 'lucide-react';
import { toast } from 'sonner';
import { api } from '@/services/api';
import { cn, driverFullName } from '@/components/waybill/utils';
import { createEmptyDriverValues } from '@/components/waybill/driver-form/driverFormSchema';
import DriverForm from '@/components/waybill/driver-form/DriverForm';
import DriverList from '@/components/waybill/drivers/DriverList';
import DriverEditPanel from '@/components/waybill/drivers/DriverEditPanel';
import ManualSubmitPanel from '@/components/waybill/submission/ManualSubmitPanel';
import ExcelUploader from '@/components/waybill/ExcelUploader';
import SubmissionSettingsPanel from '@/components/waybill/submission/SubmissionSettingsPanel';
import AutoSubmitPanel from '@/components/waybill/submission/AutoSubmitPanel';
import { useSubmissionQueue } from '@/components/waybill/submission/useSubmissionQueue';
import { useDrivers } from '@/components/waybill/drivers/useDrivers';
import '@/components/waybill/drivers/drivers.css';
import { useDriverGroups } from '@/components/waybill/submission/useDriverGroups';
import type { Driver, DriverFormValues, DriverGroup } from '@/components/waybill/types';

type TabKind = 'manage' | 'send' | 'edit' | 'manual';

interface TabItem {
  id: string;
  kind: TabKind;
  label: string;
  driverId?: string;
}

const BASE_TABS: TabItem[] = [
  { id: 'manage', kind: 'manage', label: 'مدیریت رانندگان' },
  { id: 'send', kind: 'send', label: 'ارسال بارنامه' },
];

function SendTabContent({ refreshKey, onProgress, groups }: {
  refreshKey: number;
  onProgress: () => void;
  groups: DriverGroup[];
}) {
  const { queue, busy, start, stop } = useSubmissionQueue(onProgress);
  const { stats } = useDrivers(refreshKey, true);
  return <AutoSubmitPanel queue={queue} stats={stats} busy={busy} groups={groups} onStart={start} onStop={stop} />;
}

export default function NewWaybillPage() {
  const [tabs, setTabs] = useState<TabItem[]>(BASE_TABS);
  const [activeTab, setActiveTab] = useState('manage');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [manualDriverId, setManualDriverId] = useState<string | null>(null);
  const [selectedDriverIds, setSelectedDriverIds] = useState<Set<string>>(new Set());
  const createDraft = useRef<DriverFormValues>(createEmptyDriverValues());

  const bumpRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  const { groups, reload: reloadGroups } = useDriverGroups(refreshKey);

  const handleGroupsChanged = useCallback(() => {
    reloadGroups();
    bumpRefresh();
  }, [reloadGroups, bumpRefresh]);

  const openEditTab = useCallback((driver: Driver) => {
    const id = `edit-${driver._id}`;
    setTabs((prev) => prev.some((t) => t.id === id) ? prev
      : [...prev, { id, kind: 'edit', label: driverFullName(driver), driverId: driver._id }]);
    setActiveTab(id);
  }, []);

  const openManualTab = useCallback((driver: Driver) => {
    const id = `manual-${driver._id}`;
    setManualDriverId(driver._id);
    setTabs((prev) => prev.some((t) => t.id === id) ? prev
      : [...prev, { id, kind: 'manual', label: driverFullName(driver), driverId: driver._id }]);
    setActiveTab(id);
  }, []);

  const closeTab = useCallback((id: string) => {
    setTabs((prev) => prev.filter((t) => t.id !== id));
    setActiveTab((current) => (current === id ? 'manage' : current));
    if (id.startsWith('manual-')) {
      const did = id.slice('manual-'.length);
      setManualDriverId((current) => (current === did ? null : current));
    }
  }, []);

  const handleDeleted = useCallback((driverId: string) => {
    const editId = `edit-${driverId}`;
    const manualId = `manual-${driverId}`;
    setTabs((prev) => prev.filter((t) => t.id !== editId && t.id !== manualId));
    setActiveTab((current) => (current === editId || current === manualId ? 'manage' : current));
    setManualDriverId((current) => (current === driverId ? null : current));
    setSelectedDriverIds((prev) => {
      const next = new Set(prev);
      next.delete(driverId);
      return next;
    });
    bumpRefresh();
  }, [bumpRefresh]);

  const handleToggle = useCallback(async (driver: Driver) => {
    try {
      const res = await api.post(`/driver/${driver._id}/toggle-active`, {});
      toast.success(res.data?.message || 'وضعیت راننده تغییر کرد.');
      bumpRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'تغییر وضعیت ممکن نشد.');
    }
  }, [bumpRefresh]);

  // ← handler جدید برای بارنامه برگشت
  const handleReturnTrip = useCallback(async (driver: Driver) => {
    try {
      const res = await api.post(`/driver/${driver._id}/reset-for-return`, {});
      toast.success(res.data?.message || 'بارنامه برگشت آماده شد.');
      bumpRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'خطا در آماده‌سازی بارنامه برگشت.');
    }
  }, [bumpRefresh]);

  const handleBulkActionDone = useCallback(() => {
    bumpRefresh();
  }, [bumpRefresh]);

  const handleClearSelection = useCallback(() => {
    setSelectedDriverIds(new Set());
  }, []);

  const handleEditSaved = useCallback((tabId: string) => {
    bumpRefresh();
    closeTab(tabId);
    setTimeout(() => document.getElementById('drivers-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
  }, [bumpRefresh, closeTab]);

  const active = tabs.find((t) => t.id === activeTab) ?? BASE_TABS[0];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 lg:text-3xl dark:text-white">ثبت بارنامه جدید</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          رانندگان را ثبت کنید و بارنامه‌ها را به‌صورت خودکار یا تکی به سامانه مرکزی بفرستید.
        </p>
      </div>

      <div className="drv-scroll flex gap-2 overflow-x-auto border-b border-slate-200 pb-px dark:border-white/10">
        {tabs.map((tab) => {
          const isActive = tab.id === active.id;
          const Icon = tab.kind === 'manage' ? Truck : tab.kind === 'send' ? Send : tab.kind === 'edit' ? PenTool : Send;
          const label = tab.kind === 'edit' ? `ویرایش: ${tab.label}`
            : tab.kind === 'manual' ? `ارسال: ${tab.label}` : tab.label;
          return (
            <div key={tab.id}
              className={cn('flex shrink-0 items-center gap-2 rounded-t-xl border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                isActive
                  ? tab.kind === 'edit' ? 'border-amber-500 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : tab.kind === 'manual' ? 'border-cyan-500 bg-cyan-500/5 text-cyan-600 dark:text-cyan-400'
                      : 'border-blue-500 bg-blue-500/5 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100')}>
              <button type="button" onClick={() => setActiveTab(tab.id)} className="flex cursor-pointer items-center gap-2">
                <Icon className="h-4 w-4" />
                <span className="whitespace-nowrap">{label}</span>
              </button>
              {(tab.kind === 'edit' || tab.kind === 'manual') && (
                <button type="button" onClick={() => closeTab(tab.id)} aria-label={`بستن تب ${tab.label}`}
                  className="cursor-pointer rounded p-0.5 text-slate-400 transition-colors hover:bg-rose-500/15 hover:text-rose-500">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {active.kind === 'manage' && (
        <div className="space-y-5">
          <ExcelUploader onImported={bumpRefresh} />

          <div className="overflow-hidden rounded-2xl border border-slate-200 border-b-4 border-b-slate-300 bg-white dark:border-white/10 dark:border-b-slate-950 dark:bg-slate-900/80">
            <button type="button" onClick={() => setIsFormOpen((v) => !v)} aria-expanded={isFormOpen}
              className="flex w-full cursor-pointer items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <span className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-lg">
                  <Plus className="h-5 w-5" />
                </span>
                <span className="text-right">
                  <span className="block text-base font-bold text-slate-900 dark:text-white">فرم ثبت راننده جدید</span>
                  <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                    {isFormOpen ? 'برای بستن فرم کلیک کنید' : 'برای باز کردن فرم و ثبت راننده کلیک کنید'}
                  </span>
                </span>
              </span>
              {isFormOpen ? <ChevronUp className="h-5 w-5 text-slate-400" /> : <ChevronDown className="h-5 w-5 text-slate-400" />}
            </button>

            {isFormOpen && (
              <div className="drv-fade border-t border-slate-100 p-4 dark:border-white/5">
                <DriverForm
                  mode="create"
                  initialValues={createDraft.current}
                  onValuesChange={(v) => { createDraft.current = v; }}
                  onSuccess={() => {
                    createDraft.current = createEmptyDriverValues();
                    setIsFormOpen(false);
                    bumpRefresh();
                  }}
                />
              </div>
            )}
          </div>

          <DriverList
            refreshKey={refreshKey}
            mode="manage"
            onEdit={openEditTab}
            onToggle={handleToggle}
            onDeleted={handleDeleted}
            onOpenCreate={() => { setIsFormOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
          />
        </div>
      )}

      {active.kind === 'send' && (
        <div className="space-y-4">
          <SubmissionSettingsPanel
            selectedIds={selectedDriverIds}
            groups={groups}
            onBulkActionDone={handleBulkActionDone}
            onClearSelection={handleClearSelection}
            onGroupsChanged={handleGroupsChanged}
          />

          <SendTabContent refreshKey={refreshKey} onProgress={bumpRefresh} groups={groups} />

          <DriverList
            refreshKey={refreshKey}
            mode="send"
            onSend={openManualTab}
            onToggle={handleToggle}
            onDeleted={handleDeleted}
            onReturnTrip={handleReturnTrip}
            onQueueProgress={bumpRefresh}
            selectedIds={selectedDriverIds}
            onSelectionChange={setSelectedDriverIds}
          />
        </div>
      )}

      {active.kind === 'edit' && active.driverId && (
        <DriverEditPanel
          driverId={active.driverId}
          onSaved={() => handleEditSaved(active.id)}
          onClose={() => closeTab(active.id)}
        />
      )}

      {active.kind === 'manual' && (
        <ManualSubmitPanel
          driverId={manualDriverId}
          onSelectDriver={setManualDriverId}
          onSubmitted={bumpRefresh}
        />
      )}
    </div>
  );
}