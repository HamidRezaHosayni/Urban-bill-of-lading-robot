'use client';

import { useEffect, useState } from 'react';
import { FileCheck2, TrendingUp, AlertCircle } from 'lucide-react';


export default function DashboardPage() {
  const [userName, setUserName] = useState('کاربر گرامی');

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        const user = JSON.parse(storedUser);
        setUserName(user.firstName || 'کاربر گرامی');
      } catch {
        // Ignore parse error
      }
    }
  }, []);

  const stats = [
    {
      title: 'بارنامه‌های ثبت‌شده',
      value: '۱۲',
      icon: FileCheck2,
      color: 'from-blue-500 to-indigo-600',
      shadow: 'shadow-blue-500/30',
    },
    {
      title: 'وضعیت اشتراک',
      value: 'فعال',
      icon: TrendingUp,
      color: 'from-amber-500 to-orange-600',
      shadow: 'shadow-amber-500/30',
    },
    {
      title: 'پیام‌های سیستم',
      value: '۳',
      icon: AlertCircle,
      color: 'from-rose-500 to-pink-600',
      shadow: 'shadow-rose-500/30',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">
            سلام، {userName} 👋
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            به پنل مدیریت هوشمند بارنامه شهری خوش آمدید.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="group rounded-2xl bg-gradient-to-b from-white to-slate-50 dark:from-slate-800/70 dark:to-slate-900/90 p-6 border border-slate-200/90 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 shadow-[0_18px_30px_-14px_rgba(15,23,42,0.12)] dark:shadow-[0_20px_35px_-15px_rgba(0,0,0,0.85)] transition-all duration-300 hover:-translate-y-1"
            >
              <div className="flex items-center justify-between mb-4">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${stat.color} text-white border-t border-white/40 border-b-4 border-b-black/25 shadow-lg ${stat.shadow}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
              </div>
              <h3 className="text-sm font-medium text-slate-500 dark:text-slate-400">
                {stat.title}
              </h3>
              <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 border-b-4 border-b-slate-300 dark:border-b-slate-950 p-8 min-h-[300px] flex flex-col items-center justify-center text-center">
        <p className="text-lg text-slate-500 dark:text-slate-400 mb-2">
          محتوای اصلی صفحات داشبورد در اینجا قرار می‌گیرد.
        </p>
        <p className="text-sm text-slate-400 dark:text-slate-500">
          هدر و فوتر اصلی سایت در این بخش غیرفعال هستند و فقط منوی کناری نمایش داده می‌شود.
        </p>
      </div>
    </div>
  );
}