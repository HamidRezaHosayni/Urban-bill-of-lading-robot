'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  FilePlus,
  List,
  Users,
  Settings,
  LogOut,
  ChevronRight,
  Truck,
  Menu,
  ShieldCheck,
} from 'lucide-react';
import type { User } from '@/app/(dashboard)/dashboard/layout';

interface MenuItem {
  label: string;
  href: string;
  icon: React.ElementType;
  allowedRoles: ('admin' | 'user')[];
}

const menuItems: MenuItem[] = [
  { label: 'داشبورد اصلی', href: '/dashboard', icon: LayoutDashboard, allowedRoles: ['admin', 'user'] },
  { label: 'ثبت بارنامه جدید', href: '/dashboard/waybill/new', icon: FilePlus, allowedRoles: ['admin', 'user'] },
  { label: 'لیست بارنامه‌های من', href: '/dashboard/waybill/list', icon: List, allowedRoles: ['admin', 'user'] },
  { label: 'مدیریت کاربران', href: '/dashboard/users', icon: Users, allowedRoles: ['admin'] },
  { label: 'تنظیمات سیستم', href: '/dashboard/settings', icon: Settings, allowedRoles: ['admin'] },
];

export default function Sidebar({ user }: { user: User }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const visibleMenuItems = menuItems.filter((item) => item.allowedRoles.includes(user.role));

  const handleLogout = () => {
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-change'));
    router.push('/login');
  };

  return (
    <aside
      className={`h-screen sticky top-0 bg-white/90 dark:bg-slate-900/95 backdrop-blur-xl border-l border-slate-200 dark:border-white/10 shadow-xl transition-all duration-300 ease-in-out flex flex-col shrink-0 ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* بخش بالایی */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-white/10 h-20">
        <Link 
          href="/" 
          className={`flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-lg transition-all duration-300 overflow-hidden ${
            isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'
          }`}
          title="بازگشت به صفحه اصلی"
        >
          <Truck className="h-6 w-6 shrink-0" />
          <span>پنل مدیریت</span>
        </Link>
        
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0"
        >
          {isCollapsed ? <Menu className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
        </button>
      </div>

      {/* لیست منوها */}
      <nav className="flex-1 overflow-y-hidden scrollbar-none py-6 px-3 space-y-2">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`relative flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group cursor-pointer ${
                isActive
                  ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-r-2 border-blue-500'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className={`h-5 w-5 shrink-0 ${isActive ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'}`} />
              
              <span className={`text-sm font-medium whitespace-nowrap transition-all duration-300 ${isCollapsed ? 'w-0 opacity-0' : 'w-auto opacity-100'}`}>
                {item.label}
              </span>

              {isCollapsed && (
                <div className="absolute right-full mr-2 bg-slate-800 dark:bg-slate-700 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                  {item.label}
                </div>
              )}
            </Link>
          );
        })}
      </nav>

      {/* فوتر سایدبار */}
      <div className="p-4 border-t border-slate-200 dark:border-white/10">
        <div className={`flex items-center gap-2 mb-4 transition-all duration-300 ${isCollapsed ? 'justify-center' : ''}`}>
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 text-white">
            <ShieldCheck className="h-4 w-4" />
          </div>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-800 dark:text-white truncate">{user.firstName} {user.lastName}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{user.role === 'admin' ? 'مدیر سیستم' : 'کاربر عادی'}</p>
            </div>
          )}
        </div>

        <button
          onClick={handleLogout}
          className={`flex items-center gap-3 w-full px-3 py-3 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer ${isCollapsed ? 'justify-center' : ''}`}
        >
          <LogOut className="h-5 w-5 shrink-0" />
          {!isCollapsed && <span className="text-sm font-medium">خروج از حساب</span>}
        </button>
      </div>
    </aside>
  );
}