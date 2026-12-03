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
  ChevronLeft,
  X,
  Truck,
  ShieldCheck,
} from 'lucide-react';
import { History } from 'lucide-react';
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
  { label:  'تاریخچه اسناد حمل', href: '/dashboard/history', icon: History, allowedRoles: ['admin', 'user'] },
  { label: 'مدیریت کاربران', href: '/dashboard/users', icon: Users, allowedRoles: ['admin'] },
  { label: 'تنظیمات سیستم', href: '/dashboard/settings', icon: Settings, allowedRoles: ['admin'] },
];

interface SidebarProps {
  user: User | null;
  isMobileOpen: boolean;
  onMobileClose: () => void;
}

export default function Sidebar({ user, isMobileOpen, onMobileClose }: SidebarProps) {
  const [isDesktopCollapsed, setIsDesktopCollapsed] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  const visibleMenuItems = user
    ? menuItems.filter((item) => item.allowedRoles.includes(user.role))
    : [];

  const handleLogout = () => {
    localStorage.removeItem('user');
    window.dispatchEvent(new Event('auth-change'));
    router.push('/login');
  };

  return (
    <>
      {/* Backdrop موبایل */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={onMobileClose}
          aria-hidden="true"
        />
      )}

      {/* سایدبار */}
      <aside
        className={`
          bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl
          border-l border-slate-200 dark:border-white/10
          flex flex-col shrink-0

          /* موبایل: Drawer ثابت از سمت راست */
          fixed top-0 right-0 h-full z-50 shadow-2xl
          w-[85%] max-w-[300px]
          transition-transform duration-300 ease-in-out
          ${isMobileOpen ? 'translate-x-0' : 'translate-x-full'}

          /* دسکتاپ: چسبان در کنار محتوا */
          lg:sticky lg:top-0 lg:h-screen lg:shadow-none
          lg:translate-x-0 lg:max-w-none
          ${isDesktopCollapsed ? 'lg:w-20' : 'lg:w-64'}
        `}
      >
        {/* هدر */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 dark:border-white/10 h-20 shrink-0">
          <Link
            href="/"
            onClick={onMobileClose}
            className={`flex items-center gap-2 text-blue-600 dark:text-blue-400 font-bold text-lg transition-all duration-300 overflow-hidden ${
              isDesktopCollapsed ? 'lg:w-0 lg:opacity-0' : 'w-auto opacity-100'
            }`}
            title="بازگشت به صفحه اصلی"
          >
            <Truck className="h-6 w-6 shrink-0" />
            <span>پنل مدیریت</span>
          </Link>

          <div className="flex items-center gap-2">
            {/* دکمه بستن (موبایل) */}
            <button
              onClick={onMobileClose}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-rose-100 dark:hover:bg-rose-900/30 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer shrink-0 lg:hidden"
              aria-label="بستن منو"
            >
              <X className="h-5 w-5" />
            </button>

            {/* دکمه جمع‌کردن (دسکتاپ) */}
            <button
              onClick={() => setIsDesktopCollapsed(!isDesktopCollapsed)}
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer shrink-0 hidden lg:block"
              aria-label={isDesktopCollapsed ? 'باز کردن منو' : 'بسته کردن منو'}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* منوها */}
        <nav className="flex-1 overflow-y-auto overflow-x-hidden py-6 px-3 space-y-2">
          {visibleMenuItems.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                className={`relative flex items-center gap-3 px-3 py-3 rounded-xl transition-all duration-200 group cursor-pointer ${
                  isActive
                    ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-r-2 border-blue-500'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`h-5 w-5 shrink-0 ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white'
                  }`}
                />

                <span
                  className={`text-sm font-medium whitespace-nowrap transition-all duration-300 ${
                    isDesktopCollapsed
                      ? 'lg:w-0 lg:opacity-0 lg:overflow-hidden'
                      : 'w-auto opacity-100'
                  }`}
                >
                  {item.label}
                </span>

                {/* Tooltip (فقط دسکتاپ بسته) */}
                {isDesktopCollapsed && (
                  <div className="hidden lg:block absolute right-full mr-3 bg-slate-800 dark:bg-slate-700 text-white text-xs px-2 py-1.5 rounded-md shadow-lg pointer-events-none whitespace-nowrap z-50 opacity-0 group-hover:opacity-100 transition-opacity">
                    {item.label}
                  </div>
                )}
              </Link>
            );
          })}
        </nav>

        {/* فوتر */}
        {user && (
          <div className="p-4 border-t border-slate-200 dark:border-white/10 shrink-0">
            <div
              className={`flex items-center gap-2 mb-4 transition-all duration-300 ${
                isDesktopCollapsed ? 'lg:justify-center' : ''
              }`}
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div
                className={`flex-1 min-w-0 transition-all duration-300 ${
                  isDesktopCollapsed ? 'lg:w-0 lg:opacity-0 lg:overflow-hidden' : 'w-auto opacity-100'
                }`}
              >
                <p className="text-sm font-bold text-slate-800 dark:text-white truncate">
                  {user.firstName} {user.lastName}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {user.role === 'admin' ? 'مدیر سیستم' : 'کاربر عادی'}
                </p>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className={`flex items-center gap-3 w-full px-3 py-3 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 transition-colors cursor-pointer ${
                isDesktopCollapsed ? 'lg:justify-center' : ''
              }`}
            >
              <LogOut className="h-5 w-5 shrink-0" />
              <span
                className={`text-sm font-medium whitespace-nowrap transition-all duration-300 ${
                  isDesktopCollapsed ? 'lg:w-0 lg:opacity-0 lg:overflow-hidden' : 'w-auto opacity-100'
                }`}
              >
                خروج از حساب
              </span>
            </button>
          </div>
        )}
      </aside>
    </>
  );
}