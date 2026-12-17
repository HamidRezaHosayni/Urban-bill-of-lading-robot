import { UserModel } from '../model/userModel.js';
import { SubscriptionModel } from '../model/subscriptionModel.js';
import { getPaymentSettings } from './payment_service.js';
import { logSuccess, logWarning } from './logger_service.js';

const addMonths = (date, months) => {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
};

// فعال‌سازی اشتراک توسط مدیر + ثبت رکورد در دیتابیس + لاگ
export const activateSubscription = async ({ admin, userId, planKey, startDate, note }) => {
  const user = await UserModel.findById(userId);
  if (!user) return { ok: false, status: 404, message: 'کاربر یافت نشد.' };

  const settings = await getPaymentSettings();
  const start = startDate ? new Date(startDate) : new Date();

  let months = null, expiresAt = null, price = 0, planTitle = 'اشتراک نامحدود';
  if (planKey !== 'unlimited') {
    const plan = settings.plans.find((p) => p.key === planKey);
    if (!plan) return { ok: false, status: 400, message: 'پلن انتخاب‌شده معتبر نیست.' };
    months = plan.months;
    price = plan.price;
    planTitle = plan.title;
    expiresAt = addMonths(start, months);
  }

  user.isActive = true;
  user.subscriptionPlan = planKey;
  user.subscriptionPeriod = { purchasedAt: start, expiresAt };
  user.subscriptionActivatedBy = admin._id;
  user.subscriptionActivatedAt = new Date();
  await user.save();

  const record = await SubscriptionModel.create({
    userId: user._id, planKey, planTitle, months, price,
    purchasedAt: start, expiresAt,
    activatedBy: admin._id,
    activatedByName: `${admin.firstName} ${admin.lastName}`,
    note: note || '',
  });

  await logSuccess({
    module: 'subscription', action: 'activate',
    userId: admin._id, userName: `${admin.firstName} ${admin.lastName}`,
    message: `اشتراک «${planTitle}» برای کاربر ${user.username} فعال شد.`,
    meta: { targetUserId: String(user._id), planKey, expiresAt },
  });

  return { ok: true, user, record };
};

// لیست کسانی که اشتراک تهیه کرده‌اند (آخرین وضعیت هر کاربر)
export const listSubscribers = async () => {
  const rows = await SubscriptionModel.aggregate([
    { $sort: { createdAt: -1 } },
    { $group: { _id: '$userId', last: { $first: '$$ROOT' }, count: { $sum: 1 } } },
    { $sort: { 'last.createdAt': -1 } },
    { $limit: 300 },
  ]);
  const ids = rows.map((r) => r._id);
  const users = await UserModel.find({ _id: { $in: ids } })
    .select('firstName lastName username mobile isActive subscriptionPlan subscriptionPeriod');
  const map = new Map(users.map((u) => [String(u._id), u]));
  const now = new Date();

  return rows.map((r) => {
    const u = map.get(String(r._id));
    if (!u) return null;
    const expiresAt = u.subscriptionPeriod?.expiresAt || null;
    return {
      user: {
        _id: String(u._id), firstName: u.firstName, lastName: u.lastName,
        username: u.username, mobile: u.mobile, isActive: u.isActive,
      },
      planKey: u.subscriptionPlan,
      purchasedAt: u.subscriptionPeriod?.purchasedAt || null,
      expiresAt,
      unlimited: u.subscriptionPlan === 'unlimited',
      expired: !!(expiresAt && expiresAt <= now),
      activations: r.count,
      lastActivatedByName: r.last.activatedByName,
    };
  }).filter(Boolean);
};

// جزئیات اشتراک یک کاربر + تاریخچه کامل
export const getUserSubscriptionDetail = async (userId) => {
  const user = await UserModel.findById(userId).select('-password');
  if (!user) return null;
  const records = await SubscriptionModel.find({ userId }).sort({ createdAt: -1 }).lean();
  return { user, records };
};

// انقضای خودکار: پایان اشتراک → غیرفعال شدن کاربر
export const expireSubscriptions = async () => {
  const now = new Date();
  const users = await UserModel.find({
    isActive: true,
    subscriptionPlan: { $in: ['1m', '2m', '3m', '1y'] },
    'subscriptionPeriod.expiresAt': { $ne: null, $lte: now },
  });
  for (const u of users) {
    u.isActive = false;
    await u.save();
    await logWarning({
      module: 'subscription', action: 'auto_expire',
      userId: u._id, userName: `${u.firstName} ${u.lastName}`,
      message: `اشتراک کاربر ${u.username} منقضی شد و حساب غیرفعال گردید.`,
      meta: { expiresAt: u.subscriptionPeriod?.expiresAt },
    });
  }
  return users.length;
};

export const startSubscriptionSweeper = (intervalMs = 60000) => {
  expireSubscriptions().catch(() => {});
  setInterval(() => expireSubscriptions().catch(() => {}), intervalMs);
  console.log('✅ Subscription expiry sweeper started');
};