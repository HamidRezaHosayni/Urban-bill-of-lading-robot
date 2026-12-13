'use client';

import { useState, useEffect } from 'react';
import { api } from '@/services/api';
import UserList from '@/components/dashboard/UserList';
import UserEditModal from '@/components/dashboard/UserEditModal';
import UserViewModal from '@/components/dashboard/UserViewModal';
import { toast } from 'sonner';

interface User {
  _id: string;
  firstName: string;
  lastName: string;
  username: string;
  role: 'admin' | 'user';
  isActive?: boolean;
}

interface UserStats {
  total: number;
  active: number;
  inactive: number;
  superadmins: number;
  admins: number;
}

interface UserData {
  _id: string;
  firstName: string;
  lastName: string;
  mobile: string;
  nationalCode?: string;
  email?: string;
  username?: string;
  role: 'admin' | 'user' | 'superadmin';
  isActive: boolean;
  subscription?: 'bronze' | 'silver' | 'gold' | null;
  subscriptionPeriod?: {
    purchasedAt: string | null;
    expiresAt: string | null;
  } | null;
  createdAt?: string;
}

export default function UsersManagementPage() {
  const [user, setUser] = useState<User | null>(null);
  const [users, setUsers] = useState<UserData[]>([]);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [editingUser, setEditingUser] = useState<UserData | null>(null);
  const [viewingUser, setViewingUser] = useState<UserData | null>(null);

  const isAdmin = user && user.role === 'admin';

  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        setUser(null);
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchUsers();
      fetchStats();
    }
  }, [user]);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/users');
      if (response.data.success) {
        setUsers(response.data.data);
      }
    } catch (error: any) {
      console.error('خطا در دریافت کاربران:', error.response?.data || error.message);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await api.get('/users/stats');
      if (response.data.success) {
        setStats(response.data.data);
      }
    } catch (error: any) {
      console.error('خطا در دریافت آمار:', error.response?.data || error.message);
    }
  };

  // تغییر وضعیت فعال/غیرفعال
  const handleToggleStatus = async (userId: string, currentStatus: boolean) => {
    // جلوگیری از غیرفعال کردن خود مدیر
    if (user && userId === user._id) {
      toast.error('نمی‌توانید وضعیت حساب کاربری خود را تغییر دهید');
      return;
    }

    try {
      const response = await api.put(`/users/${userId}/status`, {
        isActive: !currentStatus,
      });
      if (response.data.success) {
        toast.success(response.data.message || 'وضعیت کاربر با موفقیت تغییر کرد');
        fetchUsers();
        fetchStats();
      } else {
        toast.error(response.data.message || 'خطا در تغییر وضعیت');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || 'خطا در تغییر وضعیت کاربر';
      toast.error(message);
    }
  };

  // حذف کاربر
  const handleDelete = async (userId: string) => {
    // جلوگیری از حذف خود مدیر
    if (user && userId === user._id) {
      toast.error('نمی‌توانید حساب کاربری خود را حذف کنید');
      return;
    }

    if (!confirm('آیا از حذف این کاربر مطمئن هستید؟ این عمل قابل بازگشت نیست.')) return;

    try {
      const response = await api.delete(`/users/${userId}`);
      if (response.data.success) {
        toast.success('کاربر با موفقیت حذف شد');
        fetchUsers();
        fetchStats();
      } else {
        toast.error(response.data.message || 'خطا در حذف کاربر');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || 'خطا در حذف کاربر';
      toast.error(message);
    }
  };

  // باز کردن مودال ویرایش
  const handleEdit = (userData: UserData) => {
    setEditingUser(userData);
  };

  // باز کردن مودال مشاهده
  const handleView = (userData: UserData) => {
    setViewingUser(userData);
  };

  // ذخیره تغییرات ویرایش
  const handleSaveEdit = async (updatedData: Partial<UserData>) => {
    if (!editingUser) return;

    try {
      const response = await api.put(`/users/${editingUser._id}`, updatedData);
      if (response.data.success) {
        toast.success('اطلاعات کاربر با موفقیت به‌روزرسانی شد');
        fetchUsers();
        setEditingUser(null);
      } else {
        toast.error(response.data.message || 'خطا در به‌روزرسانی');
      }
    } catch (error: any) {
      const message = error.response?.data?.message || 'خطا در به‌روزرسانی کاربر';
      toast.error(message);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            در حال بارگذاری...
          </p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
          دسترسی غیرمجاز
        </h2>
        <p className="text-slate-500 dark:text-slate-400">
          شما دسترسی به این بخش را ندارید. فقط مدیران می‌توانند کاربران را مدیریت کنند.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* هدر صفحه */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          مدیریت کاربران
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          مشاهده، ویرایش و مدیریت کاربران ثبت‌نام‌شده در سامانه
        </p>
      </div>

      {/* کارت‌های آمار */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm p-4 border border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">کل کاربران</p>
            <p className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
              {stats.total}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm p-4 border border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">فعال</p>
            <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
              {stats.active}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm p-4 border border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">غیرفعال</p>
            <p className="text-2xl font-bold text-red-600 dark:text-red-400 mt-1">
              {stats.inactive}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm p-4 border border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">سوپر ادمین</p>
            <p className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
              {stats.superadmins}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm p-4 border border-slate-200 dark:border-white/10">
            <p className="text-xs text-slate-500 dark:text-slate-400">ادمین</p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
              {stats.admins}
            </p>
          </div>
        </div>
      )}

      {/* لیست کاربران */}
      <UserList
        users={users}
        onToggleStatus={handleToggleStatus}
        onDelete={handleDelete}
        onEdit={handleEdit}
        onView={handleView}
      />

      {/* مودال ویرایش */}
      {editingUser && (
        <UserEditModal
          user={editingUser}
          onClose={() => setEditingUser(null)}
          onSave={handleSaveEdit}
        />
      )}

      {/* مودال مشاهده */}
      {viewingUser && (
        <UserViewModal
          user={viewingUser}
          onClose={() => setViewingUser(null)}
        />
      )}
    </div>
  );
}