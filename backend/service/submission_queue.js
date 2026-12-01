import {
  getDriverById,
  getEligibleDrivers,
  markDriversQueued,
  markDriversPending,
  releaseStaleDrivers,
  setDriverStatus,
} from './driver_service.js';
import { submitDriverToBot } from './submission_service.js';
import { driverFullName, STAGE_HINTS } from '../route/waybill/function.js';

const queues = new Map();
const MAX_RESULTS = 60;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const createQueue = (userId) => ({
  userId: String(userId),
  auto: false,
  running: false,
  stopRequested: false,
  gapMs: 5000,
  items: [],
  current: null,
  startedAt: null,
  finishedAt: null,
  plannedTotal: 0,
  stats: { done: 0, success: 0, awaiting: 0, failed: 0, skipped: 0 },
  results: [],
  alerts: [],
  blockedAccounts: [],
});

const getQueue = (userId) => {
  const key = String(userId);
  if (!queues.has(key)) queues.set(key, createQueue(key));
  return queues.get(key);
};

export const getQueueState = (userId) => {
  const q = getQueue(userId);
  return {
    running: q.running,
    auto: q.auto,
    stopRequested: q.stopRequested,
    gapSeconds: Math.round(q.gapMs / 1000),
    plannedTotal: q.plannedTotal,
    itemsLeft: q.items.length,
    current: q.current,
    startedAt: q.startedAt,
    finishedAt: q.finishedAt,
    stats: { ...q.stats, total: q.plannedTotal },
    results: q.results.slice(0, 12),
    alerts: q.alerts.slice(0, 6),
  };
};

const pushResult = (q, entry) => {
  q.results.unshift({ ...entry, at: new Date().toISOString() });
  if (q.results.length > MAX_RESULTS) q.results.length = MAX_RESULTS;
};

const loop = async (q) => {
  if (q.running) return;
  q.running = true;
  q.finishedAt = null;
  q.startedAt = q.startedAt || new Date().toISOString();

  try {
    while (!q.stopRequested && q.items.length > 0) {
      const item = q.items.shift();
      q.current = { driverId: item.driverId, name: item.name, startedAt: new Date().toISOString() };

      try {
        const driver = await getDriverById(item.driverId, q.userId);

        if (!driver) {
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'skipped', message: 'راننده حذف شده است.' });
        } else if (driver.botStatus === 'success') {
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'skipped', message: 'بارنامه این راننده قبلاً ثبت نهایی شده است.' });
        } else if (driver.botStatus === 'awaiting_otp') {
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'skipped', message: 'در انتظار کد پیامکی است؛ ثبت مجدد باعث سند یتیم می‌شود.' });
        } else if (q.blockedAccounts.includes(driver.nationalCode)) {
          await setDriverStatus(driver._id, 'blocked', { lastError: 'حساب این راننده مسدود/دارای سند یتیم است.' });
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'blocked', message: 'حساب مسدود است؛ از صف رد شد.' });
        } else if (driver.lockedUntil && new Date(driver.lockedUntil) > new Date()) {
          const mins = Math.ceil((new Date(driver.lockedUntil) - Date.now()) / 60000);
          await setDriverStatus(driver._id, 'locked');
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'locked', message: `حساب ${mins} دقیقه قفل است.` });
        } else {
          await setDriverStatus(driver._id, 'running', { lastError: null, lastStage: null });
          const outcome = await submitDriverToBot(driver, item.mode);

          q.stats.done++;
          if (outcome.status === 'awaiting_otp') q.stats.awaiting++;
          else if (outcome.status === 'success') q.stats.success++;
          else q.stats.failed++;

          pushResult(q, {
            driverId: item.driverId,
            name: item.name,
            ok: outcome.ok,
            status: outcome.status,
            stage: outcome.stage,
            message: outcome.message,
            hint: STAGE_HINTS[outcome.stage] || null,
            documentId: outcome.documentId,
          });

          if (outcome.critical) {
            q.blockedAccounts.push(driver.nationalCode);
            q.alerts.unshift({
              driverId: item.driverId,
              name: item.name,
              nationalCode: driver.nationalCode,
              stage: outcome.stage,
              message: outcome.message,
              at: new Date().toISOString(),
            });
          }
        }
      } catch (error) {
        q.stats.done++;
        q.stats.failed++;
        pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'failed', message: error?.message || 'خطای داخلی صف' });
      }

      q.current = null;
      if (!q.stopRequested && q.items.length > 0) await sleep(q.gapMs);
    }
  } finally {
    if (q.stopRequested && q.items.length) {
      const ids = q.items.map((i) => i.driverId);
      await markDriversPending(q.userId, ids).catch(() => {});
      q.items = [];
    }
    q.running = false;
    q.auto = false;
    q.stopRequested = false;
    q.current = null;
    q.finishedAt = new Date().toISOString();
    await releaseStaleDrivers(q.userId).catch(() => {});
  }
};

export const startAutoQueue = async (userId, { gapSeconds = 5, includeFailed = true, driverIds = null } = {}) => {
  const q = getQueue(userId);
  if (q.running) return { started: false, message: 'صف ارسال در حال اجراست.' };

  await releaseStaleDrivers(userId);

  const eligible = await getEligibleDrivers(userId, { includeFailed, driverIds });
  if (!eligible.length) {
    return { started: false, message: 'راننده‌ای واجد شرایط ارسال نیست (همه ثبت شده، در انتظار پیامک یا قفل هستند).' };
  }

  q.auto = true;
  q.stopRequested = false;
  q.gapMs = Math.max(2, Number(gapSeconds) || 5) * 1000;
  q.startedAt = new Date().toISOString();
  q.finishedAt = null;
  q.plannedTotal = eligible.length;
  q.stats = { done: 0, success: 0, awaiting: 0, failed: 0, skipped: 0 };
  q.results = [];
  q.alerts = [];
  q.blockedAccounts = [];
  q.items = eligible.map((d) => ({
    driverId: String(d._id),
    name: driverFullName(d),
    nationalCode: d.nationalCode,
    mode: 'auto',
  }));

  await markDriversQueued(userId, q.items.map((i) => i.driverId));
  void loop(q);

  return { started: true, count: eligible.length, message: `${eligible.length} راننده در صف ارسال قرار گرفت.` };
};

export const enqueueSingleDriver = async (userId, driver) => {
  const q = getQueue(userId);
  const id = String(driver._id);

  if (q.items.some((i) => i.driverId === id) || q.current?.driverId === id) {
    return { queued: false, message: 'این راننده همین حالا در صف است.' };
  }

  q.items.unshift({ driverId: id, name: driverFullName(driver), nationalCode: driver.nationalCode, mode: 'manual' });
  if (!q.running) q.plannedTotal = q.items.length;
  else q.plannedTotal += 1;

  await setDriverStatus(id, 'queued', { lastError: null, lastStage: null });
  void loop(q);

  return { queued: true, message: 'در صف ارسال قرار گرفت.' };
};

export const stopQueue = async (userId) => {
  const q = getQueue(userId);
  if (!q.running) {
    await releaseStaleDrivers(userId);
    return { stopped: false, message: 'صف فعالی وجود ندارد.' };
  }
  q.stopRequested = true;
  const pendingIds = q.items.map((i) => i.driverId);
  if (pendingIds.length) await markDriversPending(userId, pendingIds);
  q.items = [];
  return { stopped: true, message: 'درخواست توقف ثبت شد؛ راننده در حال پردازش کامل می‌شود.' };
};

export const resetQueueIfIdle = async (userId) => {
  const q = getQueue(userId);
  if (!q.running) await releaseStaleDrivers(userId);
};