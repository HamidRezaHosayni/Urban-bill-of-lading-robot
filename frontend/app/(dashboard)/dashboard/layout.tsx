'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Sidebar from '@/components/dashboard/Sidebar';
import { api } from '@/services/api';

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: 'admin' | 'user';
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUserData = async () => {
      try {
        const response = await api.get('/auth/me');
        if (response.data.success) {
          setUser(response.data.user);
          localStorage.setItem('user', JSON.stringify(response.data.user));
          window.dispatchEvent(new Event('auth-change'));
        }
      } catch (error: any) {
        if (error.response?.status === 401) {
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

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#04070f]">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#04070f] transition-colors duration-300 flex  max-w-full overflow-x-hidden">
      {/* سایدبار به عنوان ستون اول */}
      <Sidebar user={user} />
      
      {/* محتوای اصلی به عنوان ستون دوم */}
      <main className="flex-1 min-w-0 p-6 lg:p-8 transition-all duration-300">
        {children}
      </main>
    </div>
  );
}