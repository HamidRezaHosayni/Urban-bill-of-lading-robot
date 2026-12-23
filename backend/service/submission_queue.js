import mongoose from 'mongoose';
import {
  getDriverById, getEligibleDrivers, markDriversQueued, markDriversPending,
  releaseStaleDrivers, runSubmissionMaintenance, setDriverStatus,
  dailySendGuard, otpGuard, blockDriver, OTP_MAX_UNFULFILLED, OTP_MAX_WRONG,
} from './driver_service.js';

import { submitDriverToBot } from './submission_service.js';
import { driverFullName, STAGE_HINTS, CIRCUIT_THRESHOLD, CIRCUIT_PAUSE_MS } from '../route/waybill/function.js';

const queues = new Map();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let sweeperTimer = null;

export const startMaintenanceSweeper = (intervalMs = 20000) => {
  if (sweeperTimer) return;
  sweeperTimer = setInterval(() => {
    runSubmissionMaintenance().catch((e) => console.error('Sweeper:', e?.message));
  }, intervalMs);
  console.log('✅ Maintenance sweeper started');
};

const createQueue = (userId) => ({
  userId: String(userId), auto: false, running: false, stopRequested: false,
  alwaysOn: false,  // ← حالت همیشه فعال
  gapMs: 5000, items: [], current: null, startedAt: null, finishedAt: null, plannedTotal: 0,
  stats: { done: 0, success: 0, awaiting: 0, failed: 0, skipped: 0 },
  results: [], alerts: [], blockedAccounts: [], infraFailStreak: 0, pausedUntil: null,
  groupId: null, groupName: null,
});

const getQueue = (userId) => {
  const k = String(userId);
  if (!queues.has(k)) queues.set(k, createQueue(k));
  return queues.get(k);
};

export const getQueueState = (userId) => {
  const q = getQueue(userId);
  return {
    running: q.running, auto: q.auto, stopRequested: q.stopRequested,
    alwaysOn: q.alwaysOn,  // ← اضافه شد
    gapSeconds: Math.round(q.gapMs / 1000),
    plannedTotal: q.plannedTotal, itemsLeft: q.items.length, current: q.current,
    startedAt: q.startedAt, finishedAt: q.finishedAt,
    stats: { ...q.stats, total: q.plannedTotal },
    results: q.results.slice(0, 12), alerts: q.alerts.slice(0, 6),
    infraFailStreak: q.infraFailStreak,
    pausedUntil: q.pausedUntil ? new Date(q.pausedUntil).toISOString() : null,
    groupId: q.groupId, groupName: q.groupName,
  };
};

const pushResult = (q, e) => {
  q.results.unshift({ ...e, at: new Date().toISOString() });
  if (q.results.length > 60) q.results.length = 60;
};

const loop = async (q) => {
  if (q.running) return;
  q.running = true; q.finishedAt = null;
  q.startedAt = q.startedAt || new Date().toISOString();

  try {
    while (!q.stopRequested) {

      // ═══════════ فاز ۱: پردازش items موجود ═══════════
      if (q.items.length > 0) {
        if (q.pausedUntil && Date.now() < q.pausedUntil) {
          q.current = { driverId: null, name: 'توقف موقت صف', startedAt: new Date().toISOString() };
          await sleep(Math.min(q.pausedUntil - Date.now(), 20000));
          continue;
        }
        if (q.pausedUntil) { q.pausedUntil = null; q.infraFailStreak = 0; }

        await runSubmissionMaintenance(q.userId).catch(() => {});
        const item = q.items.shift();
        q.current = { driverId: item.driverId, name: item.name, startedAt: new Date().toISOString() };

        const skip = (msg, status = 'skipped') => {
          q.stats.skipped++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status, message: msg });
        };

        try {
          const driver = await getDriverById(item.driverId, q.userId);

          if (!driver) {
            skip('راننده حذف شده است.');
          }
          else if (driver.manualOnly && item.mode !== 'manual') {
            skip('راننده در حالت فقط دستی است — ربات اجازه ارسال ندارد.', 'skipped');
          }
          else if (driver.botStatus === 'success') {
            skip('قبلاً ثبت نهایی شده.');
          }
          else if (driver.botStatus === 'awaiting_otp') {
            skip('کد پیامکی هنوز معتبر است.');
          }
          else if (driver.botStatus === 'in_trip') {
            skip('راننده در حال سفر است — پس از پایان تایمر دوباره بررسی می‌شود.', 'skipped');
          }
          else if (q.blockedAccounts.includes(driver.nationalCode)) {
            skip('حساب مسدود است.', 'blocked');
          }
          else if (driver.lockedUntil && new Date(driver.lockedUntil) > new Date()) {
            skip(`قفل تا ${new Date(driver.lockedUntil).toLocaleTimeString('fa-IR')}.`, 'locked');
          }
          else if (!otpGuard(driver).allow) {
            const g = otpGuard(driver);
            if (g.hard) {
              await blockDriver(driver._id, {
                reason: g.counters.unfulfilled >= OTP_MAX_UNFULFILLED ? 'otp_unfulfilled_limit'
                      : g.counters.wrong >= OTP_MAX_WRONG ? 'otp_wrong_twice'
                      : 'otp_guard_block',
                message: g.reason,
              });
            }
            skip(g.reason, 'blocked');
          }
          else if (!dailySendGuard(driver).allowed) {
            const dg = dailySendGuard(driver);
            skip(dg.message || `سقف ارسال روزانه (${dg.limit} بار) پر شده است.`, 'skipped');
          }
          else {
            await setDriverStatus(driver._id, 'running', { lastError: null, lastStage: null });
            const o = await submitDriverToBot(driver, item.mode);

            q.stats.done++;
            if (o.status === 'awaiting_otp') q.stats.awaiting++;
            else if (o.status === 'success') q.stats.success++;
            else q.stats.failed++;

            pushResult(q, {
              driverId: item.driverId, name: item.name, ok: o.ok, status: o.status,
              stage: o.stage, message: o.message, hint: STAGE_HINTS[o.stage] || null,
              documentId: o.documentId,
            });

            if (!o.ok && o.retryable && !o.critical) {
              q.infraFailStreak++;
              if (q.infraFailStreak >= CIRCUIT_THRESHOLD) {
                q.pausedUntil = Date.now() + CIRCUIT_PAUSE_MS;
                q.alerts.unshift({
                  driverId: item.driverId, name: 'سامانه مرکزی', nationalCode: '-',
                  stage: 'circuit_open',
                  message: `${CIRCUIT_THRESHOLD} خطای پشت‌سرهم؛ صف ${CIRCUIT_PAUSE_MS / 60000} دقیقه متوقف شد.`,
                  at: new Date().toISOString(),
                });
              }
            } else if (o.ok) {
              q.infraFailStreak = 0;
            }

            if (o.critical) {
              q.blockedAccounts.push(driver.nationalCode);
              q.alerts.unshift({
                driverId: item.driverId, name: item.name, nationalCode: driver.nationalCode,
                stage: o.stage, message: o.message, at: new Date().toISOString(),
              });
            }
          }
        } catch (error) {
          q.stats.done++; q.stats.failed++;
          pushResult(q, { driverId: item.driverId, name: item.name, ok: false, status: 'failed', message: error?.message });
        }

        q.current = null;
        if (!q.stopRequested && q.items.length) await sleep(q.gapMs);
        continue;
      }

      // ═══════════ فاز ۲: رفرش راننده‌های واجد شرایط (همیشه فعال) ═══════════
      q.current = { driverId: null, name: 'در انتظار راننده واجد شرایط...', startedAt: new Date().toISOString() };

      // صبر ۶۰ ثانیه قبل از رفرش بعدی
      const waitMs = Math.max(60000, q.gapMs * 12);
      await sleep(waitMs);

      if (q.stopRequested) break;

      // رفرش: maintenance + eligible drivers
      await runSubmissionMaintenance(q.userId).catch(() => {});
      const eligible = await getEligibleDrivers(q.userId, {
        includeFailed: true,
        groupId: q.groupId ? new mongoose.Types.ObjectId(q.groupId) : null,
      });

      if (eligible.length > 0) {
        q.items = eligible.map((d) => ({
          driverId: String(d._id), name: driverFullName(d), nationalCode: d.nationalCode, mode: 'auto',
        }));
        q.plannedTotal += eligible.length;
        await markDriversQueued(q.userId, q.items.map((i) => i.driverId));
        console.log(`🔄[QUEUE] ${eligible.length} راننده واجد شرایط جدید به صف اضافه شد`);
      }

      continue;
    }
  } finally {
    if (q.items.length) {
      await markDriversPending(q.userId, q.items.map((i) => i.driverId)).catch(() => {});
      q.items = [];
    }
    q.running = false; q.auto = false; q.stopRequested = false;
    q.current = null; q.pausedUntil = null; q.infraFailStreak = 0;
    q.finishedAt = new Date().toISOString();
    await releaseStaleDrivers(q.userId).catch(() => {});
    await runSubmissionMaintenance(q.userId).catch(() => {});
  }
};

export const startAutoQueue = async (userId, { gapSeconds = 5, includeFailed = true, driverIds = null, groupId = null, groupName = null, alwaysOn = true } = {}) => {
  const q = getQueue(userId);
  if (q.running) return { started: false, message: 'صف در حال اجراست.' };

  await runSubmissionMaintenance(userId);
  await releaseStaleDrivers(userId);

  const eligible = await getEligibleDrivers(userId, { includeFailed, driverIds, groupId });

  Object.assign(q, {
    auto: true, stopRequested: false, alwaysOn: true,  // ← همیشه true
    gapMs: Math.max(2, Number(gapSeconds) || 5) * 1000,
    startedAt: new Date().toISOString(), finishedAt: null,
    plannedTotal: eligible.length,
    stats: { done: 0, success: 0, awaiting: 0, failed: 0, skipped: 0 },
    results: [], alerts: [], blockedAccounts: [], infraFailStreak: 0, pausedUntil: null,
    groupId: groupId ? String(groupId) : null,
    groupName: groupName || null,
    items: eligible.map((d) => ({
      driverId: String(d._id), name: driverFullName(d), nationalCode: d.nationalCode, mode: 'auto',
    })),
  });

  if (eligible.length > 0) {
    await markDriversQueued(userId, q.items.map((i) => i.driverId));
  }
  void loop(q);

  const modeText = ' (همیشه فعال — هر ۶۰ ثانیه رفرش)';
  const scopeText = groupName ? `گروه «${groupName}»` : '';
  return {
    started: true,
    count: eligible.length,
    message: `${scopeText}${eligible.length} راننده در صف ارسال قرار گرفت${modeText}.`,
    alwaysOn: true,
  };
};


export const enqueueSingleDriver = async (userId, driver) => {
  const q = getQueue(userId);
  const id = String(driver._id);
  if (q.items.some((i) => i.driverId === id) || q.current?.driverId === id) {
    return { queued: false, message: 'این راننده در صف است.' };
  }
  q.items.unshift({ driverId: id, name: driverFullName(driver), nationalCode: driver.nationalCode, mode: 'manual' });
  q.plannedTotal = q.running ? q.plannedTotal + 1 : q.items.length;
  await setDriverStatus(id, 'queued', { lastError: null, lastStage: null });
  void loop(q);
  return { queued: true, message: 'در صف ارسال قرار گرفت.' };
};

export const stopQueue = async (userId) => {
  const q = getQueue(userId);
  if (!q.running) { await releaseStaleDrivers(userId); return { stopped: false, message: 'صف فعالی نیست.' }; }
  q.stopRequested = true; q.pausedUntil = null;
  if (q.items.length) await markDriversPending(userId, q.items.map((i) => i.driverId));
  q.items = [];
  return { stopped: true, message: 'توقف ثبت شد.' };
};

export const resetQueueIfIdle = async (userId) => {
  await runSubmissionMaintenance(userId);
  if (!getQueue(userId).running) await releaseStaleDrivers(userId);
};