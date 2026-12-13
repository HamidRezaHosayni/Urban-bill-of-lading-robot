'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/dashboard/Sidebar';
import { api } from '@/services/api';
import { Menu } from 'lucide-react';

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: 'admin' | 'user';
  isActive?: boolean;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await api.get('/auth/me');
        if (response.data.success) {
          const userData = response.data.user;
          setUser(userData);
          localStorage.setItem('user', JSON.stringify(userData));
          window.dispatchEvent(new Event('auth-change'));

          // فقط بررسی ساده - بدون redirect پیچیده
          if (userData.isActive === false) {
            localStorage.removeItem('user');
            localStorage.removeItem('token');
            router.replace('/account-disabled');
            return;
          }
        }
      } catch (error: any) {
      const status = error.response?.status;
      const message = error.response?.data?.message || '';

      // ✅ حساب غیرفعال → صفحه account-disabled
      if (status === 403 && (message.includes('غیرفعال') || error.response?.data?.code === 'ACCOUNT_DISABLED')) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        window.dispatchEvent(new Event('auth-change'));
        router.replace('/account-disabled');
        return;
      }

      if (status === 401) {
        localStorage.removeItem('user');
        window.dispatchEvent(new Event('auth-change'));
        router.push('/login');
      }
    } finally {
      setLoading(false);
    }
    };

    fetchUserData();
  }, [router]);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#04070f] flex">
      <Sidebar
        user={user}
        isMobileOpen={isMobileMenuOpen}
        onMobileClose={() => setIsMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl border-b border-slate-200 dark:border-white/10 px-4 py-3 flex items-center justify-between shrink-0">
          <button
            onClick={() => setIsMobileMenuOpen(true)}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-blue-100 dark:hover:bg-blue-900/30 hover:text-blue-600 dark:hover:text-blue-400 transition-colors cursor-pointer"
            aria-label="باز کردن منو"
          >
            <Menu className="h-5 w-5" />
          </button>

          {user && (
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-800 dark:text-white">
                {user.firstName} {user.lastName}
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 text-white">
                <span className="text-xs font-bold">
                  {user.firstName.charAt(0)}
                </span>
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 relative">
          {loading && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-50/80 dark:bg-[#04070f]/80 backdrop-blur-sm">
              <div className="flex flex-col items-center gap-3">
                <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  در حال بارگذاری پنل...
                </p>
              </div>
            </div>
          )}

          {children}
        </main>
      </div>
    </div>
  );
}