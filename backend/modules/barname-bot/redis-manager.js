// ============================================================
// redis-manager.js - مدیریت Redis
// ============================================================

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let redis;
try {
  redis = require('redis');
} catch (e) {
  redis = null;
}

import { REDIS_KEYS, TIMINGS } from './constants.js';
import { log } from './utils.js';

let client = null;

export async function connectRedis(url = 'redis://localhost:6379') {
  if (client) return client;

  if (!redis) {
    throw new Error('پکیج redis نصب نیست.');
  }

  client = redis.createClient({ url });
  client.on('error', (err) => log('Redis', `خطا: ${err.message}`, null, 'error'));
  client.on('connect', () => log('Redis', 'اتصال برقرار شد', null, 'success'));

  await client.connect();
  log('Redis', 'به Redis متصل شد', url, 'success');
  return client;
}

function getUserKey(nationalCode) {
  return `${REDIS_KEYS.USER_PREFIX}${nationalCode}`;
}

export async function saveUserRecord(nationalCode, data) {
  const key = getUserKey(nationalCode);
  const flatData = {};

  for (const [k, v] of Object.entries(data)) {
    if (typeof v === 'object' && v !== null) {
      flatData[k] = JSON.stringify(v);
    } else {
      flatData[k] = String(v);
    }
  }

  await client.hSet(key, flatData);
  await client.expire(key, TIMINGS.RECORD_TTL_SECONDS);

  log('Redis', `رکورد کاربر ${nationalCode} ذخیره شد`, { key, ttl: TIMINGS.RECORD_TTL_SECONDS }, 'success');
}

export async function getUserRecord(nationalCode) {
  const key = getUserKey(nationalCode);
  const data = await client.hGetAll(key);

  if (!data || Object.keys(data).length === 0) {
    log('Redis', `رکوردی برای کاربر ${nationalCode} یافت نشد`, null, 'warning');
    return null;
  }

  log('Redis', `رکورد کاربر ${nationalCode} بازیابی شد`, Object.keys(data), 'success');

  const parsed = {};
  for (const [k, v] of Object.entries(data)) {
    try {
      parsed[k] = JSON.parse(v);
    } catch {
      if (!isNaN(v) && v !== '') {
        parsed[k] = Number(v);
      } else if (v === 'true') {
        parsed[k] = true;
      } else if (v === 'false') {
        parsed[k] = false;
      } else {
        parsed[k] = v;
      }
    }
  }

  return parsed;
}

export async function updateUserRecord(nationalCode, updates) {
  const key = getUserKey(nationalCode);
  const flatUpdates = {};

  for (const [k, v] of Object.entries(updates)) {
    if (typeof v === 'object' && v !== null) {
      flatUpdates[k] = JSON.stringify(v);
    } else {
      flatUpdates[k] = String(v);
    }
  }

  await client.hSet(key, flatUpdates);
  await client.expire(key, TIMINGS.RECORD_TTL_SECONDS);

  log('Redis', `رکورد کاربر ${nationalCode} به‌روز شد`, Object.keys(updates), 'success');
}

export async function deleteUserRecord(nationalCode) {
  const key = getUserKey(nationalCode);
  await client.del(key);
  log('Redis', `رکورد کاربر ${nationalCode} حذف شد`, null, 'warning');
}

export async function userExists(nationalCode) {
  const key = getUserKey(nationalCode);
  const exists = await client.exists(key);
  return exists === 1;
}

export async function cleanupExpiredRecords() {
  const keys = await client.keys(`${REDIS_KEYS.USER_PREFIX}*`);
  const now = Date.now();
  let cleaned = 0;

  for (const key of keys) {
    const data = await client.hGetAll(key);
    if (!data || Object.keys(data).length === 0) continue;

    const status = data.status;
    const otpSentAt = parseInt(data.otpSentAt);
    const lockedAt = parseInt(data.lockedAt);

    let shouldDelete = false;

    if (status === 'pending_otp' && otpSentAt && (now - otpSentAt) > TIMINGS.OTP_VALIDITY_MINUTES * 60 * 1000) {
      shouldDelete = true;
    }
    if (status === 'otp_wrong_locked' && lockedAt && (now - lockedAt) > TIMINGS.LOCK_DURATION_MINUTES * 60 * 1000) {
      shouldDelete = true;
    }
    if (status === 'otp_correct_locked' && lockedAt && (now - lockedAt) > TIMINGS.LOCK_DURATION_MINUTES * 60 * 1000) {
      shouldDelete = true;
    }
    if (status === 'completed' && lockedAt && (now - lockedAt) > TIMINGS.RECORD_TTL_SECONDS * 1000) {
      shouldDelete = true;
    }

    if (shouldDelete) {
      await client.del(key);
      cleaned++;
      log('Redis', `رکورد منقضی پاک شد: ${key}`, null, 'warning');
    }
  }

  return cleaned;
}

export async function disconnectRedis() {
  if (client) {
    await client.quit();
    log('Redis', 'اتصال Redis بسته شد', null, 'info');
  }
}