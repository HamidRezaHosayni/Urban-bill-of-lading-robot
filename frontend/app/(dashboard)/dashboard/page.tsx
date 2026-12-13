'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/services/api';
import { toast } from 'sonner';
import {
  Users,
  Truck,
  Package,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  Activity,
  Zap,
  Shield,
  AlertTriangle,
  FilePlus,
  History,
  Settings,
  Play,
  Pause,
  RefreshCw,
  ArrowLeft,
  Layers,
  BarChart3,
} from 'lucide-react';

interface DriverStats {
  total: number;
  active: number;
  inactive: number;
  pending: number;
  running: number;
  success: number;
  blocked: number;
  queued: number;
}

interface QueueState {
  isRunning: boolean;
  currentDriverId: string | null;
  currentDriverName: string | null;
  pendingCount: number;
  completedCount: number;
  failedCount: number;
  startedAt: string | null;
}

interface GroupInfo {
  _id: string;
  name: string;
  driverCount: number;
}

interface LogEntry {
  _id: string;
  driverName: string;
  nationalCode: string;
  status: 'success' | 'failed' | 'running';
  message: string;
  createdAt: string;
}

interface UserInfo {
  firstName: string;
  lastName: string;
  username: string;
  role: 'admin' | 'user';
  subscription?: 'bronze' | 'silver' | 'gold' | null;
  subscriptionPeriod?: {
    expiresAt: string | null;
  } | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserInfo | null>(null);
  const [stats, setStats] = useState<DriverStats | null>(null);
  const [queue, setQueue] = useState<QueueState | null>(null);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [recentLogs, setRecentLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // بارگذاری اطلاعات کاربر از localStorage
  useEffect(() => {
    const storedUser = localStorage.getItem('user');
    if (storedUser) {
      try {
        setUser(JSON.parse(storedUser));
      } catch {
        // ignore
      }
    }
  }, []);

  // بارگذاری تمام داده‌های داشبورد
  const fetchDashboardData = useCallback(async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);

      const [metaRes, queueRes, groupsRes, logsRes] = await Promise.allSettled([
        api.get('/driver/meta'),
        api.get('/submission/queue'),
        api.get('/driver-group'),
        api.get('/submission/logs', { params: { limit: 10 } }),
      ]);

      if (metaRes.status === 'fulfilled' && metaRes.value.data.success) {
        setStats(metaRes.value.data.stats);
      }

      if (queueRes.status === 'fulfilled' && queueRes.value.data.success) {
        setQueue(queueRes.value.data.queue);
      }

      if (groupsRes.status === 'fulfilled' && groupsRes.value.data.success) {
        setGroups(groupsRes.value.data.groups);
      }

      if (logsRes.status === 'fulfilled' && logsRes.value.data.success) {
        setRecentLogs(logsRes.value.data.logs);
      }

      if (showToast) toast.success('اطلاعات به‌روزرسانی شد');
    } catch (error: any) {
      console.error('Dashboard fetch error:', error);
      if (showToast) toast.error('خطا در به‌روزرسانی اطلاعات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Polling برای وضعیت صف (هر ۵ ثانیه)
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const res = await api.get('/submission/queue');
        if (res.data.success) {
          setQueue(res.data.queue);
        }
      } catch {
        // silent
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = () => fetchDashboardData(true);

  // محاسبه روزهای باقی‌مانده اشتراک
  const getSubscriptionInfo = () => {
    if (!user?.subscription) return { label: 'ندارد', color: 'text-slate-400', days: null };
    
    const labels = { bronze: 'برنزی', silver: 'نقره‌ای', gold: 'طلایی' };
    const colors = { bronze: 'text-orange-600', silver: 'text-slate-400', gold: 'text-yellow-500' };
    
    let days: number | null = null;
    if (user.subscriptionPeriod?.expiresAt) {
      const exp = new Date(user.subscriptionPeriod.expiresAt);
      const now = new Date();
      days = Math.ceil((exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }

    return { label: labels[user.subscription], color: colors[user.subscription], days };
  };

  const subInfo = getSubscriptionInfo();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-blue-500 border-t-transparent" />
          <p className="text-sm text-slate-500 dark:text-slate-400">در حال بارگذاری داشبورد...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* هدر داشبورد */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-slate-900 dark:text-white">
            سلام، {user?.firstName || 'کاربر گرامی'} 👋
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            به پنل مدیریت هوشمند بارنامه شهری خوش آمدید.
          </p>
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          <span className="text-sm font-medium">به‌روزرسانی</span>
        </button>
      </div>

      {/* کارت‌های آماری اصلی */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* کل راننده‌ها */}
        <StatCard
          icon={Users}
          label="کل راننده‌ها"
          value={stats?.total || 0}
          color="from-blue-500 to-indigo-600"
          shadow="shadow-blue-500/30"
        />

        {/* راننده‌های فعال */}
        <StatCard
          icon={CheckCircle2}
          label="فعال"
          value={stats?.active || 0}
          color="from-green-500 to-emerald-600"
          shadow="shadow-green-500/30"
        />

        {/* در صف ارسال */}
        <StatCard
          icon={Clock}
          label="در صف"
          value={stats?.queued || 0}
          color="from-amber-500 to-orange-600"
          shadow="shadow-amber-500/30"
        />

        {/* مسدود شده */}
        <StatCard
          icon={AlertTriangle}
          label="مسدود"
          value={stats?.blocked || 0}
          color="from-red-500 to-rose-600"
          shadow="shadow-red-500/30"
        />
      </div>

      {/* ردیف دوم: وضعیت صف + اشتراک */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* وضعیت صف ارسال */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-600 text-white">
                <Activity className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white">وضعیت صف ارسال</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">بروزرسانی خودکار هر ۵ ثانیه</p>
              </div>
            </div>
            <div className={`flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${
              queue?.isRunning 
                ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}>
              <div className={`h-2 w-2 rounded-full ${queue?.isRunning ? 'bg-green-500 animate-pulse' : 'bg-slate-400'}`} />
              {queue?.isRunning ? 'در حال اجرا' : 'متوقف'}
            </div>
          </div>

          {queue?.isRunning && queue.currentDriverName && (
            <div className="mb-4 p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-blue-600 dark:text-blue-400 mb-1">در حال پردازش:</p>
              <p className="font-bold text-blue-900 dark:text-blue-100">{queue.currentDriverName}</p>
            </div>
          )}

          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <p className="text-2xl font-bold text-slate-900 dark:text-white">{queue?.pendingCount || 0}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">در انتظار</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-green-600 dark:text-green-400">{queue?.completedCount || 0}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">موفق</p>
            </div>
            <div className="text-center">
              <p className="text-2xl font-bold text-red-600 dark:text-red-400">{queue?.failedCount || 0}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">ناموفق</p>
            </div>
          </div>
        </div>

        {/* وضعیت اشتراک */}
        <div className="rounded-2xl bg-gradient-to-br from-slate-50 to-white dark:from-slate-900/80 dark:to-slate-800/80 border border-slate-200 dark:border-white/10 p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white">وضعیت اشتراک</h3>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-600 dark:text-slate-400">پلن:</span>
              <span className={`font-bold ${subInfo.color}`}>{subInfo.label}</span>
            </div>
            {subInfo.days !== null && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-600 dark:text-slate-400">روزهای باقی‌مانده:</span>
                <span className={`font-bold ${subInfo.days > 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {subInfo.days > 0 ? subInfo.days : 'منقضی شده'}
                </span>
              </div>
            )}
          </div>

          <button
            onClick={() => router.push('/dashboard/settings')}
            className="w-full mt-4 flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors text-sm font-medium"
          >
            <Settings className="h-4 w-4" />
            مدیریت اشتراک
          </button>
        </div>
      </div>

      {/* ردیف سوم: گروه‌ها + دسترسی سریع */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* گروه‌های رانندگان */}
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white">
                <Layers className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white">گروه‌های رانندگان</h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400">{groups.length} گروه</span>
          </div>

          {groups.length === 0 ? (
            <div className="text-center py-8 text-slate-400 dark:text-slate-500">
              <Layers className="h-12 w-12 mx-auto mb-2 opacity-50" />
              <p className="text-sm">هنوز گروهی ایجاد نشده</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {groups.slice(0, 5).map((group) => (
                <div key={group._id} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-100 dark:bg-cyan-900/30 text-cyan-600 dark:text-cyan-400">
                      <Truck className="h-4 w-4" />
                    </div>
                    <span className="text-sm font-medium text-slate-900 dark:text-white">{group.name}</span>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{group.driverCount} راننده</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* دسترسی سریع */}
        <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-6">
          <div className="flex items-center gap-2 mb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 text-white">
              <Zap className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white">دسترسی سریع</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <QuickAction
              icon={FilePlus}
              label="ثبت بارنامه جدید"
              onClick={() => router.push('/dashboard/waybill/new')}
              color="from-blue-500 to-indigo-600"
            />
            <QuickAction
              icon={History}
              label="تاریخچه اسناد"
              onClick={() => router.push('/dashboard/history')}
              color="from-green-500 to-emerald-600"
            />
            <QuickAction
              icon={Users}
              label="مدیریت رانندگان"
              onClick={() => router.push('/dashboard/drivers')}
              color="from-amber-500 to-orange-600"
            />
            <QuickAction
              icon={BarChart3}
              label="گزارش‌ها"
              onClick={() => router.push('/dashboard/reports')}
              color="from-purple-500 to-pink-600"
            />
          </div>
        </div>
      </div>

      {/* آخرین فعالیت‌ها */}
      <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-pink-600 text-white">
              <Clock className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white">آخرین فعالیت‌ها</h3>
          </div>
          <button
            onClick={() => router.push('/dashboard/logs')}
            className="text-xs text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
          >
            مشاهده همه
            <ArrowLeft className="h-3 w-3" />
          </button>
        </div>

        {recentLogs.length === 0 ? (
          <div className="text-center py-8 text-slate-400 dark:text-slate-500">
            <Clock className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p className="text-sm">هنوز فعالیتی ثبت نشده</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {recentLogs.map((log) => (
              <div key={log._id} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  log.status === 'success' 
                    ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                    : log.status === 'failed'
                    ? 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400'
                    : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                }`}>
                  {log.status === 'success' ? (
                    <CheckCircle2 className="h-4 w-4" />
                  ) : log.status === 'failed' ? (
                    <XCircle className="h-4 w-4" />
                  ) : (
                    <Clock className="h-4 w-4 animate-spin" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                    {log.driverName || log.nationalCode}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{log.message}</p>
                </div>
                <span className="text-xs text-slate-400 dark:text-slate-500 whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// کامپوننت کارت آماری
function StatCard({ icon: Icon, label, value, color, shadow }: {
  icon: any;
  label: string;
  value: number;
  color: string;
  shadow: string;
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-white/10 p-4 hover:shadow-lg transition-shadow">
      <div className="flex items-center justify-between mb-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white shadow-lg ${shadow}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <p className="text-2xl font-bold text-slate-900 dark:text-white">{value}</p>
      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{label}</p>
    </div>
  );
}

// کامپوننت دسترسی سریع
function QuickAction({ icon: Icon, label, onClick, color }: {
  icon: any;
  label: string;
  onClick: () => void;
  color: string;
}) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors group"
    >
      <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${color} text-white shadow-lg group-hover:scale-110 transition-transform`}>
        <Icon className="h-6 w-6" />
      </div>
      <span className="text-xs font-medium text-slate-700 dark:text-slate-300 text-center">{label}</span>
    </button>
  );
}