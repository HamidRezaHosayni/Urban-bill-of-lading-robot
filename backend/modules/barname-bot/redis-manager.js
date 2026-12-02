// ============================================================
// redis-manager.js — رکورد session + سهمیه روزانه (جدا از هم)
// ============================================================

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let redis;
try { redis = require('redis'); } catch { redis = null; }

import { REDIS_KEYS, TIMINGS } from './constants.js';
import { log, tehranDayInfo } from './utils.js';

let client = null;
let connectPromise = null;

export async function connectRedis(url = process.env.REDIS_URL || 'redis://localhost:6379') {
  if (client?.isReady) return client;
  if (connectPromise) return connectPromise;
  if (!redis) throw new Error('پکیج redis نصب نیست.');

  connectPromise = (async () => {
    const c = redis.createClient({
      url,
      socket: { reconnectStrategy: (r) => Math.min(r * 200, 3000) },
    });
    c.on('error', (err) => log('Redis', `خطا: ${err.message}`, null, 'error'));
    await c.connect();
    client = c;
    log('Redis', 'متصل شد', url, 'success');
    return c;
  })();

  try { return await connectPromise; }
  catch (e) { client = null; throw e; }
  finally { connectPromise = null; }
}

export async function getRedis() {
  if (client?.isReady) return client;
  return await connectRedis();
}

const userKey = (nc) => `${REDIS_KEYS.USER_PREFIX}${nc}`;
const quotaKey = (nc) => `${REDIS_KEYS.QUOTA_PREFIX}${nc}`;

const NUMERIC = new Set(['otpSentAt', 'otpValidityMinutes', 'createdAt', 'postSuccessLockUntil']);
const BOOL = new Set(['isPostSuccessLocked']);

const flatten = (d) => {
  const o = {};
  for (const [k, v] of Object.entries(d)) {
    o[k] = v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? '');
  }
  return o;
};

// ───────── رکورد session (TTL کوتاه) ─────────

export async function saveUserRecord(nationalCode, data) {
  const r = await getRedis();
  const key = userKey(nationalCode);
  await r.multi().del(key).hSet(key, flatten(data)).expire(key, TIMINGS.RECORD_TTL_SECONDS).exec();
}

export async function getUserRecord(nationalCode) {
  const r = await getRedis();
  const data = await r.hGetAll(userKey(nationalCode));
  if (!data || Object.keys(data).length === 0) return null;
  const out = {};
  for (const [k, v] of Object.entries(data)) {
    if (NUMERIC.has(k)) out[k] = v === '' ? null : Number(v);
    else if (BOOL.has(k)) out[k] = v === 'true';
    else out[k] = v;
  }
  return out;
}

export async function updateUserRecord(nationalCode, updates) {
  const r = await getRedis();
  const key = userKey(nationalCode);
  await r.multi().hSet(key, flatten(updates)).expire(key, TIMINGS.RECORD_TTL_SECONDS).exec();
}

export async function deleteUserRecord(nationalCode) {
  const r = await getRedis();
  await r.del(userKey(nationalCode));
}

// ───────── سهمیه روزانه (TTL تا نیمه‌شب تهران) ─────────

const emptyQuota = () => {
  const { dayKey } = tehranDayInfo();
  return { dayKey, unfulfilled: 0, wrong: 0, blockedUntil: '', blockReason: '' };
};

export async function getQuota(nationalCode) {
  const r = await getRedis();
  const raw = await r.hGetAll(quotaKey(nationalCode));
  const { dayKey } = tehranDayInfo();

  if (!raw || Object.keys(raw).length === 0 || raw.dayKey !== dayKey) {
    const fresh = emptyQuota();
    await saveQuota(nationalCode, fresh);
    return fresh;
  }

  return {
    dayKey: raw.dayKey,
    unfulfilled: Number(raw.unfulfilled) || 0,
    wrong: Number(raw.wrong) || 0,
    blockedUntil: raw.blockedUntil || '',
    blockReason: raw.blockReason || '',
  };
}

export async function saveQuota(nationalCode, quota) {
  const r = await getRedis();
  const { ttlSeconds } = tehranDayInfo();
  const key = quotaKey(nationalCode);
  await r.multi().del(key).hSet(key, flatten(quota)).expire(key, ttlSeconds).exec();
  log('Quota', `سهمیه ${nationalCode}`, quota, 'redis');
}

export async function patchQuota(nationalCode, patch) {
  const current = await getQuota(nationalCode);
  const next = { ...current, ...patch };
  await saveQuota(nationalCode, next);
  return next;
}

export async function resetQuotaCounters(nationalCode) {
  const { dayKey } = tehranDayInfo();
  const current = await getQuota(nationalCode);
  return await saveQuota(nationalCode, {
    dayKey, unfulfilled: 0, wrong: 0,
    blockedUntil: current.blockedUntil, blockReason: current.blockReason,
  });
}

// ───────── پاکسازی ─────────
export async function cleanupExpiredRecords() {
  const r = await getRedis();
  let cleaned = 0;
  for await (const key of r.scanIterator({ MATCH: `${REDIS_KEYS.USER_PREFIX}*`, COUNT: 100 })) {
    const d = await r.hGetAll(key);
    if (!d?.status) continue;
    if (d.status === 'completed') { await r.del(key); cleaned++; }
  }
  return cleaned;
}

export async function disconnectRedis() {
  if (client) { await client.quit(); client = null; }
}