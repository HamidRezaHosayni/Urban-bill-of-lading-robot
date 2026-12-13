'use client';

import { useState } from 'react';
import { Eye, Edit, Trash2, ToggleLeft, ToggleRight } from 'lucide-react';

interface User {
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
  createdAt?: string;
}

interface UserListProps {
  users: User[];
  onToggleStatus: (userId: string, currentStatus: boolean) => void;
  onDelete: (userId: string) => void;
  onEdit: (user: User) => void;
  onView: (user: User) => void;
}

export default function UserList({
  users,
  onToggleStatus,
  onDelete,
  onEdit,
  onView,
}: UserListProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.mobile?.includes(searchTerm) ||
      user.nationalCode?.includes(searchTerm) ||
      user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      user.username?.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' && user.isActive) ||
      (statusFilter === 'inactive' && !user.isActive);

    return matchesSearch && matchesStatus;
  });

  const subscriptionLabel: Record<string, string> = {
    bronze: 'برنزی',
    silver: 'نقره‌ای',
    gold: 'طلایی',
  };

  const roleLabel: Record<string, string> = {
    admin: 'ادمین',
    user: 'کاربر',
    superadmin: 'سوپر ادمین',
  };

  return (
    <div className="bg-white dark:bg-slate-800/50 rounded-xl shadow-sm border border-slate-200 dark:border-white/10">
      {/* نوار جستجو و فیلتر */}
      <div className="p-4 border-b border-slate-200 dark:border-white/10 flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          placeholder="جستجو: نام، موبایل، کد ملی، ایمیل..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="flex-1 px-4 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg
                     bg-white dark:bg-slate-700 text-slate-900 dark:text-white
                     focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-4 py-2 text-sm border border-slate-300 dark:border-slate-600 rounded-lg
                     bg-white dark:bg-slate-700 text-slate-900 dark:text-white outline-none"
        >
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </div>

      {/* جدول */}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 dark:bg-slate-900/50">
            <tr>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">نام</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">موبایل</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">نقش</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">اشتراک</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">وضعیت</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">تاریخ ثبت</th>
              <th className="px-4 py-3 text-right font-medium text-slate-600 dark:text-slate-300">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
            {filteredUsers.map((user) => (
              <tr key={user._id} className="hover:bg-slate-50 dark:hover:bg-white/5 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-medium text-slate-900 dark:text-white">
                    {user.firstName} {user.lastName}
                  </div>
                  {user.username && (
                    <div className="text-xs text-slate-500 dark:text-slate-400">{user.username}</div>
                  )}
                </td>
                <td className="px-4 py-3 text-slate-700 dark:text-slate-300" dir="ltr">
                  {user.mobile || '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium
                    ${user.role === 'superadmin'
                      ? 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300'
                      : user.role === 'admin'
                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300'
                      : 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300'
                    }`}>
                    {roleLabel[user.role] || user.role}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {user.subscription ? (
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium
                      ${user.subscription === 'gold'
                        ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300'
                        : user.subscription === 'silver'
                        ? 'bg-slate-200 text-slate-800 dark:bg-slate-600 dark:text-slate-300'
                        : 'bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-300'
                      }`}>
                      {subscriptionLabel[user.subscription]}
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium
                    ${user.isActive
                      ? 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300'
                      : 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300'
                    }`}>
                    {user.isActive ? 'فعال' : 'غیرفعال'}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-500 dark:text-slate-400">
                  {user.createdAt
                    ? new Date(user.createdAt).toLocaleDateString('fa-IR')
                    : '—'}
                </td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    {/* دکمه مشاهده */}
                    <button
                      onClick={() => onView(user)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-600
                                 dark:text-slate-400 dark:hover:bg-blue-900/30 dark:hover:text-blue-400
                                 transition-colors"
                      title="مشاهده جزئیات"
                    >
                      <Eye className="h-4 w-4" />
                    </button>

                    {/* دکمه ویرایش */}
                    <button
                      onClick={() => onEdit(user)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-600
                                 dark:text-slate-400 dark:hover:bg-amber-900/30 dark:hover:text-amber-400
                                 transition-colors"
                      title="ویرایش"
                    >
                      <Edit className="h-4 w-4" />
                    </button>

                    {/* دکمه تغییر وضعیت */}
                    <button
                      onClick={() => onToggleStatus(user._id, user.isActive)}
                      className={`p-1.5 rounded-lg transition-colors
                        ${user.isActive
                          ? 'text-slate-600 hover:bg-red-50 hover:text-red-600 dark:text-slate-400 dark:hover:bg-red-900/30 dark:hover:text-red-400'
                          : 'text-slate-600 hover:bg-green-50 hover:text-green-600 dark:text-slate-400 dark:hover:bg-green-900/30 dark:hover:text-green-400'
                        }`}
                      title={user.isActive ? 'غیرفعال کردن' : 'فعال کردن'}
                    >
                      {user.isActive ? (
                        <ToggleRight className="h-4 w-4" />
                      ) : (
                        <ToggleLeft className="h-4 w-4" />
                      )}
                    </button>

                    {/* دکمه حذف */}
                    <button
                      onClick={() => onDelete(user._id)}
                      className="p-1.5 rounded-lg text-slate-600 hover:bg-red-50 hover:text-red-600
                                 dark:text-slate-400 dark:hover:bg-red-900/30 dark:hover:text-red-400
                                 transition-colors"
                      title="حذف"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12 text-slate-400 dark:text-slate-500">
            کاربری یافت نشد
          </div>
        )}
      </div>
    </div>
  );
}