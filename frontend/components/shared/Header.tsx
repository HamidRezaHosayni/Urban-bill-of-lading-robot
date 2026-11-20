'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Menu,
  X,
  Truck,
  User,
  LogOut,
  ChevronDown,
  LayoutDashboard,
  LogIn,
  Smartphone,
} from 'lucide-react';

interface UserInfo {
  name?: string;
  mobile?: string;
  nationalCode?: string;
}

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [user, setUser] = useState<UserInfo | null>(null);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  const navLinks = [
    { name: 'صفحه اصلی', href: '/' },
    { name: 'نحوه عملکرد', href: '/how-it-works' },
    { name: 'مدارک لازم', href: '/documents' },
    { name: 'دانلود اپ پیامک‌خوان', href: '/download-app', isApp: true },
    { name: 'سوالات متداول', href: '/faq' },
  ];

  // بررسی وضعیت لاگین کاربر از localStorage (ایمن برای Hydration در Next.js)
  useEffect(() => {
    const checkAuth = () => {
      try {
        const storedUser = localStorage.getItem('user');
        const token = localStorage.getItem('token');

        if (storedUser) {
          setUser(JSON.parse(storedUser));
        } else if (token) {
          setUser({ name: 'کاربر سامانه' });
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      }
    };

    checkAuth();

    // گوش دادن به تغییرات لاگین/لاگ‌اوت در سایر بخش‌های برنامه
    window.addEventListener('storage', checkAuth);
    window.addEventListener('auth-change', checkAuth);

    return () => {
      window.removeEventListener('storage', checkAuth);
      window.removeEventListener('auth-change', checkAuth);
    };
  }, [pathname]);

  // بستن دراپ‌داون هنگام کلیک بیرون از آن
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // تابع خروج از حساب کاربری
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setUser(null);
    setIsDropdownOpen(false);
    setIsMenuOpen(false);
    window.dispatchEvent(new Event('auth-change'));
    router.push('/');
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-[#060a14]/85 backdrop-blur-xl border-b border-blue-500/20 shadow-[0_12px_35px_-10px_rgba(0,0,0,0.85)]">
      {/* خط نوری ظریف بالای هدر */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-blue-400/50 to-transparent" />

      <div className="container mx-auto flex h-20 items-center justify-between px-4">
        {/* لوگو با آیکون سه‌بعدی هماهنگ با فوتر */}
        <Link href="/" className="group flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-700 text-white border-t border-white/40 border-b-4 border-b-indigo-950 shadow-[0_8px_20px_-4px_rgba(59,130,246,0.65)] transition-transform duration-200 group-hover:-translate-y-0.5">
            <Truck className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-bold text-base md:text-lg text-white tracking-tight group-hover:text-blue-300 transition-colors">
              دستیار هوشمند بارنامه
            </span>
            <span className="text-[11px] text-slate-400 hidden sm:block">
              سامانه سریع ثبت بارنامه شهری
            </span>
          </div>
        </Link>

        {/* منوی دسکتاپ داخل کپسول شیشه‌ای فرورفته */}
        <nav className="hidden lg:flex items-center gap-1 rounded-2xl bg-slate-900/75 p-1.5 border border-white/10 shadow-[inset_0_2px_8px_rgba(0,0,0,0.6)]">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-gradient-to-b from-blue-600/30 to-blue-700/20 text-white border border-blue-400/30 shadow-[0_4px_12px_rgba(37,99,235,0.25)]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                {link.isApp && <Smartphone className="h-3.5 w-3.5 text-cyan-400" />}
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* بخش احراز هویت (دکمه ورود یا آیکون کاربر) + دکمه منوی موبایل */}
        <div className="flex items-center gap-3">
          {!user ? (
            /* حالت ۱: کاربر وارد نشده است -> دکمه سه‌بعدی ورود / ثبت‌نام */
            <Link
              href="/login"
              className="hidden md:inline-flex items-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2.5 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-900 shadow-[0_10px_22px_-6px_rgba(37,99,235,0.75)] transition-all duration-200 hover:-translate-y-0.5 hover:brightness-110 active:translate-y-0.5 active:border-b-2"
            >
              <LogIn className="h-4 w-4" />
              <span>ورود / ثبت‌نام</span>
            </Link>
          ) : (
            /* حالت ۲: کاربر وارد شده است -> آیکون کاربر + دراپ‌داون */
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                aria-expanded={isDropdownOpen}
                aria-label="منوی حساب کاربری"
                className="group flex items-center gap-2 rounded-xl bg-gradient-to-b from-slate-800 to-slate-900 p-1.5 pl-3 border border-white/15 border-b-4 border-b-slate-950 shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/40 active:translate-y-0.5 active:border-b-2 cursor-pointer"
              >
                <div className="relative flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 text-white shadow-inner">
                  <User className="h-5 w-5" />
                  {/* نشانگر آنلاین بودن */}
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-900" />
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                    isDropdownOpen ? 'rotate-180 text-blue-400' : ''
                  }`}
                />
              </button>

              {/* منوی دراپ‌داون سه‌بعدی کاربر */}
              {isDropdownOpen && (
                <div className="absolute left-0 mt-3 w-60 rounded-2xl bg-slate-900/95 p-2 border border-white/15 border-b-4 border-b-slate-950 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.95)] backdrop-blur-xl">
                  {/* هدر اطلاعات کاربر */}
                  <div className="px-3 py-2.5 mb-1.5 rounded-xl bg-slate-950/80 border border-white/5 shadow-inner">
                    <p className="text-xs font-bold text-white truncate">
                      {user.name || 'کاربر احراز هویت شده'}
                    </p>
                    {(user.mobile || user.nationalCode) && (
                      <p className="text-[11px] text-slate-400 font-mono mt-1" dir="ltr">
                        {user.mobile || user.nationalCode}
                      </p>
                    )}
                  </div>

                  {/* لینک پروفایل کاربر */}
                  <Link
                    href="/profile"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-200 transition-colors hover:bg-blue-500/15 hover:text-white"
                  >
                    <User className="h-4 w-4 text-blue-400" />
                    <span>پروفایل کاربری</span>
                  </Link>

                  {/* لینک پنل و بارنامه‌ها */}
                  <Link
                    href="/dashboard"
                    onClick={() => setIsDropdownOpen(false)}
                    className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-slate-200 transition-colors hover:bg-blue-500/15 hover:text-white"
                  >
                    <LayoutDashboard className="h-4 w-4 text-cyan-400" />
                    <span>پنل ثبت بارنامه</span>
                  </Link>

                  <div className="my-1.5 h-[1px] bg-white/10" />

                  {/* دکمه خروج از حساب کاربری */}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-rose-400 transition-colors hover:bg-rose-500/15 hover:text-rose-300 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>خروج از حساب کاربری</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* دکمه همبرگری منوی موبایل */}
          <button
            type="button"
            aria-label="باز و بسته کردن منو"
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800/90 text-slate-200 border border-white/10 border-b-4 border-b-slate-950 transition-all active:translate-y-0.5 active:border-b-2 cursor-pointer"
            onClick={() => setIsMenuOpen(!isMenuOpen)}
          >
            {isMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* منوی کشویی موبایل */}
      {isMenuOpen && (
        <div className="lg:hidden border-t border-white/10 bg-[#080e1c]/98 backdrop-blur-xl px-4 py-4 space-y-2 shadow-2xl">
          {navLinks.map((link) => {
            const isActive = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setIsMenuOpen(false)}
                className={`flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-600/20 text-white border border-blue-400/30'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white'
                }`}
              >
                {link.isApp && <Smartphone className="h-4 w-4 text-cyan-400" />}
                <span>{link.name}</span>
              </Link>
            );
          })}

          <div className="pt-3 mt-2 border-t border-white/10">
            {!user ? (
              <Link
                href="/login"
                onClick={() => setIsMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-blue-500 to-blue-600 py-3 text-sm font-bold text-white border-t border-blue-300/60 border-b-4 border-b-blue-900 shadow-lg"
              >
                <LogIn className="h-4 w-4" />
                <span>ورود / ثبت‌نام</span>
              </Link>
            ) : (
              <div className="space-y-2">
                <Link
                  href="/profile"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-2.5 rounded-xl bg-slate-900 px-4 py-3 text-sm text-slate-200 border border-white/10"
                >
                  <User className="h-4 w-4 text-blue-400" />
                  <span>پروفایل کاربری</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500/15 py-3 text-sm font-medium text-rose-400 border border-rose-500/30 cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                  <span>خروج از حساب کاربری</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}