'use client';

import { X, Calendar, Mail, Phone, User, Shield } from 'lucide-react';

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
  subscriptionPeriod?: {
    purchasedAt: string | null;
    expiresAt: string | null;
  } | null;
  createdAt?: string;
}

interface UserViewModalProps {
  user: User;
  onClose: () => void;
}

export default function UserViewModal({ user, onClose }: UserViewModalProps) {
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-slate-800 rounded-2xl shadow-2xl w-full max-w-lg">
        {/* هدر */}
        <div className="flex items-center justify-between p-6 border-b border-slate-200 dark:border-white/10">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            جزئیات کاربر
          </h2>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            <X className="h-5 w-5 text-slate-500" />
          </button>
        </div>

        {/* محتوا */}
        <div className="p-6 space-y-4">
          {/* آواتار و نام */}
          <div className="flex items-center gap-4 pb-4 border-b border-slate-200 dark:border-white/10">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-blue-500 to-cyan-500 text-white">
              <User className="h-8 w-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                {user.firstName} {user.lastName}
              </h3>
              {user.username && (
                <p className="text-sm text-slate-500 dark:text-slate-400">@{user.username}</p>
              )}
            </div>
          </div>

          {/* اطلاعات */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <Phone className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-slate-700 dark:text-slate-300" dir="ltr">
                {user.mobile}
              </span>
            </div>

            {user.email && (
              <div className="flex items-center gap-3">
                <Mail className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  {user.email}
                </span>
              </div>
            )}

            {user.nationalCode && (
              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-700 dark:text-slate-300" dir="ltr">
                  کد ملی: {user.nationalCode}
                </span>
              </div>
            )}

            <div className="flex items-center gap-3">
              <Shield className="h-4 w-4 text-slate-400" />
              <span className="text-sm text-slate-700 dark:text-slate-300">
                نقش: {roleLabel[user.role] || user.role}
              </span>
            </div>

            {user.subscription && (
              <div className="flex items-center gap-3">
                <Shield className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  اشتراک: {subscriptionLabel[user.subscription] || user.subscription}
                </span>
              </div>
            )}

            {user.createdAt && (
              <div className="flex items-center gap-3">
                <Calendar className="h-4 w-4 text-slate-400" />
                <span className="text-sm text-slate-700 dark:text-slate-300">
                  تاریخ ثبت: {new Date(user.createdAt).toLocaleDateString('fa-IR')}
                </span>
              </div>
            )}
          </div>

          {/* وضعیت */}
          <div className={`p-3 rounded-lg ${
            user.isActive
              ? 'bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
              : 'bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
          }`}>
            <p className="text-sm font-medium text-center">
              {user.isActive ? '✓ حساب فعال است' : '✗ حساب غیرفعال است'}
            </p>
          </div>
        </div>

        {/* دکمه بستن */}
        <div className="p-6 border-t border-slate-200 dark:border-white/10">
          <button
            onClick={onClose}
            className="w-full px-4 py-2 bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300
                       rounded-lg hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors"
          >
            بستن
          </button>
        </div>
      </div>
    </div>
  );
}