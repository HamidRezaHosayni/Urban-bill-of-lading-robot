import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let jalaali;
try { jalaali = require('jalaali-js'); } catch { jalaali = null; }

// ───────── تاریخ شمسی (Asia/Tehran) ─────────
export function getPersianDateTime(futureMinutes = 10) {
  const target = new Date(Date.now() + futureMinutes * 60 * 1000);
  const parts = new Intl.DateTimeFormat('en-u-nu-latn', {
    timeZone: 'Asia/Tehran',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(target);

  const get = (t) => parts.find((p) => p.type === t)?.value ?? '00';
  const gy = Number(get('year')), gm = Number(get('month')), gd = Number(get('day'));

  let jy, jm, jd;
  if (jalaali) {
    const j = jalaali.toJalaali(gy, gm, gd);
    jy = j.jy; jm = j.jm; jd = j.jd;
  } else {
    const fa = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(target);
    const f = (t) => fa.find((p) => p.type === t)?.value ?? '0';
    jy = Number(f('year')); jm = Number(f('month')); jd = Number(f('day'));
  }

  return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}  ${get('hour')}:${get('minute')}`;
}

// ───────── روز تهران (ایران از ۱۴۰۱ ساعت تابستانی ندارد) ─────────
const TEHRAN_OFFSET_MS = 3.5 * 3600 * 1000;

export function tehranDayInfo() {
  const shifted = new Date(Date.now() + TEHRAN_OFFSET_MS);
  const dayKey = shifted.toISOString().slice(0, 10);
  const nextMidnightUtc = Date.UTC(
    shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate() + 1
  ) - TEHRAN_OFFSET_MS;

  return {
    dayKey,
    resetAt: new Date(nextMidnightUtc),
    ttlSeconds: Math.max(60, Math.ceil((nextMidnightUtc - Date.now()) / 1000)),
    secondsToReset: Math.max(1, Math.ceil((nextMidnightUtc - Date.now()) / 1000)),
  };
}

export const hoursFromNow = (h) => new Date(Date.now() + (Number(h) || 0) * 3600 * 1000);

export function delay(ms) { return new Promise((r) => setTimeout(r, ms)); }

export function humanDelay(base = 700, jitter = 400) {
  return delay(base + Math.floor(Math.random() * jitter));
}

export function remainingMinutesUntil(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return 0;
  const ms = t - Date.now();
  return ms <= 0 ? 0 : Math.ceil(ms / 60000);
}

export function isOtpExpired(otpSentAt, validityMinutes) {
  const at = Number(otpSentAt);
  if (!Number.isFinite(at) || at <= 0) return true;
  return Date.now() > at + (Number(validityMinutes) || 5) * 60000;
}

export function extractFromHtml(html, id) {
  if (typeof html !== 'string') return null;
  const m = html.match(new RegExp(`id="${id}"[^>]*value="([^"]*)"`, 'i'));
  return m ? m[1] : null;
}

export function extractCaptchaImageUrl(html) {
  if (typeof html !== 'string') return null;
  const m = html.match(/id="dntCaptchaImg"[^>]*src="([^"]*)"/i);
  return m ? m[1] : null;
}

// ───────── لاگ ─────────
const LEVEL = process.env.BOT_LOG_LEVEL || 'warn';
const RANK = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };
const TYPE_RANK = { error: 1, warning: 2, success: 3, info: 3, request: 4, captcha: 4, redis: 4 };

export function log(stage, message, data = null, type = 'info') {
  if ((RANK[LEVEL] ?? 2) < (TYPE_RANK[type] ?? 3)) return;
  const prefix = `[${new Date().toISOString()}] [${stage}]`;
  const line = data !== null && data !== undefined
    ? `${prefix} ${message} ${typeof data === 'object' ? JSON.stringify(data) : data}`
    : `${prefix} ${message}`;
  if (type === 'error') console.error(line);
  else if (type === 'warning') console.warn(line);
  else console.log(line);
}

// ───────── retry: حداکثر ۳ تلاش ─────────
export async function withRetry(fn, {
  attempts = 3, base = 1000, cap = 4000, shouldRetry = () => false, label = 'op',
} = {}) {
  let last;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await fn();
      if (!shouldRetry(res)) return { ok: true, value: res, attempts: i };
      last = res;
    } catch (e) {
      if (!shouldRetry(e)) return { ok: false, value: undefined, error: e, attempts: i };
      last = e;
    }
    if (i < attempts) {
      const wait = Math.min(cap, base * 2 ** (i - 1)) + Math.floor(Math.random() * 300);
      log(label, `تلاش ${i}/${attempts} ناموفق — انتظار ${wait}ms`, null, 'warning');
      await delay(wait);
    }
  }
  return { ok: false, value: last, attempts };
}

// ───────── قرارداد خطا ─────────
// infra = قابل تلاش مجدد، بدون قفل کاربر
const POLICY = {
  validation:        { retryable: false, blocks: false },
  login_page:        { retryable: true,  blocks: false },
  login:             { retryable: true,  blocks: false },
  form_page:         { retryable: true,  blocks: false },
  register:          { retryable: true,  blocks: false },
  unexpected:        { retryable: true,  blocks: false },

  pending_otp:       { retryable: false, blocks: false },
  otp_expired:       { retryable: false, blocks: false },
  otp_wrong:         { retryable: false, blocks: false },

  locked:            { retryable: false, blocks: true },
  blocked:           { retryable: false, blocks: true },
  daily_otp_limit:   { retryable: false, blocks: true },
  otp_wrong_blocked: { retryable: false, blocks: true },
  not_found:         { retryable: false, blocks: false },
};

export function botError(stage, message, extra = {}) {
  const p = POLICY[stage] || POLICY.unexpected;
  return {
    success: false,
    error: {
      stage, message,
      retryable: p.retryable,
      blocks: p.blocks,
      ambiguous: false,
      attempts: 0,
      ...extra,
    },
  };
}

export function safeBody(data, limit = 400) {
  if (typeof data === 'string') return data.slice(0, limit);
  try { return JSON.parse(JSON.stringify(data)); } catch { return String(data).slice(0, limit); }
}