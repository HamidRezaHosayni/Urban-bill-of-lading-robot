import { SystemLogModel } from '../model/systemLogModel.js';

// تعداد روزهای نگهداری لاگ
const RETENTION_DAYS = 7;

// حداکثر تعداد رکورد برگشتی برای یک روز (محافظت از UI)
const MAX_ENTRIES_PER_DAY = 2000;

// تاریخ روز به فرمت YYYY-MM-DD (وقت محلی سرور)
const getDayString = (d = new Date()) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// اولین روز مجاز (امروز + ۶ روز قبل = ۷ روز)
const getCutoffDay = (retentionDays = RETENTION_DAYS) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (retentionDays - 1));
  return getDayString(d);
};

/**
 * ثبت یک لاگ در دیتابیس
 * سطوح: info | success | warning | error
 * هرگز باعث crash برنامه نمی‌شود
 */
export const log = async ({
  level = 'info',
  module,
  action,
  userId = null,
  userName = null,
  message,
  ip = null,
  meta = {},
} = {}) => {
  try {
    if (!message) return;
    await SystemLogModel.create({
      day: getDayString(),
      timestamp: new Date(),
      level,
      module: module || 'system',
      action: action || 'unknown',
      userId: userId || null,
      userName: userName || null,
      message,
      ip: ip || null,
      meta: meta || {},
    });
  } catch (err) {
    // اگر دیتابیس در دسترس نبود، فقط کنسول — برنامه نباید بخوابد
    console.error('[Logger] DB write failed:', err?.message || err);
  }
};

// ---- توابع کمکی ----
export const logInfo    = (payload) => log({ level: 'info',    ...payload });
export const logSuccess = (payload) => log({ level: 'success', ...payload });
export const logWarning = (payload) => log({ level: 'warning', ...payload });
export const logError   = (payload) => log({ level: 'error',   ...payload });

/**
 * لیست روزهای دارای لاگ (فقط ۷ روز اخیر) + تعداد لاگ هر روز
 */
export const listLogDays = async () => {
  const cutoff = getCutoffDay();
  const rows = await SystemLogModel.aggregate([
    { $match: { day: { $gte: cutoff } } },
    { $group: { _id: '$day', count: { $sum: 1 } } },
    { $sort: { _id: -1 } },
  ]);
  return rows.map((r) => ({ date: r._id, count: r.count }));
};

/**
 * خواندن لاگ‌های یک روز با فیلتر سطح و جستجوی متنی
 */
export const readLogForDay = async (date, { level = null, search = '' } = {}) => {
  const safeDate = String(date).replace(/[^0-9-]/g, '');

  const filter = { day: safeDate };
  if (level && level !== 'all') filter.level = level;

  if (search && search.trim()) {
    const rx = new RegExp(
      search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      'i'
    );
    filter.$or = [
      { message: rx },
      { module: rx },
      { action: rx },
      { userName: rx },
    ];
  }

  const [total, filteredCount, docs] = await Promise.all([
    SystemLogModel.countDocuments({ day: safeDate }),
    SystemLogModel.countDocuments(filter),
    SystemLogModel.find(filter)
      .sort({ timestamp: -1 })
      .limit(MAX_ENTRIES_PER_DAY)
      .lean(),
  ]);

  return {
    date: safeDate,
    total,
    filteredCount,
    entries: docs.map((e) => ({
      timestamp: e.timestamp,
      level: e.level,
      module: e.module,
      action: e.action,
      userId: e.userId ? String(e.userId) : null,
      userName: e.userName,
      message: e.message,
      ip: e.ip,
      meta: e.meta,
    })),
  };
};

/**
 * حذف کامل لاگ‌های یک روز (بدون هیچ بازنویسی)
 */
export const deleteLogDay = async (date) => {
  const safeDate = String(date).replace(/[^0-9-]/g, '');
  const result = await SystemLogModel.deleteMany({ day: safeDate });
  return (result.deletedCount ?? 0) > 0;
};

/**
 * پاکسازی فوری روزهای قدیمی‌تر از بازه نگهداری
 * (TTL ایندکس هم به‌صورت خودکار همین کار را می‌کند؛ این برای شروع سرور است)
 */
export const pruneOldLogs = async (retentionDays = RETENTION_DAYS) => {
  try {
    const cutoff = getCutoffDay(retentionDays);
    const result = await SystemLogModel.deleteMany({ day: { $lt: cutoff } });
    const deleted = result.deletedCount ?? 0;
    if (deleted > 0) {
      console.log(`[Logger] ${deleted} لاگ قدیمی‌تر از ${retentionDays} روز حذف شد.`);
    }
    return deleted;
  } catch (err) {
    console.error('[Logger] prune failed:', err?.message || err);
    return 0;
  }
};