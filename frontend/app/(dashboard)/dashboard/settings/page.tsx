'use client';

import { useState } from 'react';
import { ScrollText, CreditCard, UserCheck } from 'lucide-react';
import SystemLogsTab from '@/components/dashboard/SystemLogsTab';
import PaymentSettingsTab from '@/components/dashboard/PaymentSettingsTab';
import SubscriptionActivationTab from '@/components/dashboard/SubscriptionActivationTab';

type Tab = 'logs' | 'payment' | 'activation';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('logs');

  const tabs: { key: Tab; label: string; icon: any }[] = [
    { key: 'logs', label: 'لاگ‌های سیستمی', icon: ScrollText },
    { key: 'payment', label: 'اطلاعات پرداخت', icon: CreditCard },
    { key: 'activation', label: 'فعال‌سازی اشتراک', icon: UserCheck },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">تنظیمات سیستم</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">مدیریت و پایش عملکرد سامانه</p>
      </div>

      <div className="border-b border-slate-200 dark:border-white/10 overflow-x-auto">
        <nav className="flex gap-6">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button key={t.key} onClick={() => setActiveTab(t.key)}
                className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  activeTab === t.key
                    ? 'border-amber-500 text-amber-600 dark:text-amber-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}>
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </nav>
      </div>

      {activeTab === 'logs' && <SystemLogsTab />}
      {activeTab === 'payment' && <PaymentSettingsTab />}
      {activeTab === 'activation' && <SubscriptionActivationTab />}
    </div>
  );
}