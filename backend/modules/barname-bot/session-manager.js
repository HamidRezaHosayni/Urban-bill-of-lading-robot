// ============================================================
// session-manager.js — نشست تاریخچه، dedup لاگین، کش مستقل
// ============================================================

import { createHttpClient, httpGet, httpPost } from './http-client.js';
import { solveCaptcha } from './captcha-handler.js';
import { connectRedis, getRedis, getUserRecord } from './redis-manager.js';
import { BASE_URL, TIMINGS, CAPTCHA_TYPE } from './constants.js';
import {
  extractFromHtml, extractCaptchaImageUrl, log, withRetry, humanDelay,
} from './utils.js';

export const URLS_HIST = {
  LOGIN_PAGE: `${BASE_URL}/Barname/Account/Login`,
  LOGIN_API: `${BASE_URL}/Barname/Account/OldLogin`,
  HISTORY_PAGE: `${BASE_URL}/Barname/History/History`,
  HISTORY_LIST: process.env.BARNAME_HISTORY_LIST_URL
    || `${BASE_URL}/Barname/History/GetHistoryFirstList`,
};

const SESSION_TTL = Number(process.env.HISTORY_SESSION_TTL) || 900;
const histKey = (nc) => `barname:hist:${nc}`;
const inflight = new Map();

const isInfra = (s) => [408, 502, 503, 504].includes(s);
const isNetErr = (e) => ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'ENOTFOUND'].includes(e?.code);
const shouldRetry = (r) => isInfra(r?.status) || isNetErr(r);

// ═══════════════════════════════════════════════
// تشخیص صحیح صفحه (رفع false positive)
// ═══════════════════════════════════════════════
const titleOf = (html) => {
  const m = String(html ?? '').match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return m ? m[1].replace(/\s+/g, ' ').trim() : '';
};

// صفحه لاگین فقط از روی <title> یا فرم لاگین شناسایی می‌شود
export const isLoginPage = (body) => {
  if (typeof body !== 'string') return false;
  const title = titleOf(body);
  if (title && /ورود\s*به\s*سامانه/.test(title)) return true;
  if (!title
      && /id=["']NationalCode["']/i.test(body)
      && /id=["']Password["']/i.test(body)
      && !/id=["']myTable["']/i.test(body)) return true;
  return false;
};

// تأیید مثبت: این واقعاً صفحه تاریخچه است
export const isHistoryPage = (body) =>
  typeof body === 'string'
  && (/GetHistoryFirstList/i.test(body)
      || /id=["']myTable["']/i.test(body)
      || /id=["']TableThird["']/i.test(body));

// ═══════════════════════════════════════════════
// جمع‌آوری کوکی — سازگار با همه نسخه‌های tough-cookie
// ═══════════════════════════════════════════════
const parseCookieString = (str, map) => {
  if (!str || typeof str !== 'string') return;
  for (const part of str.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) map.set(part.slice(0, idx).trim(), part.slice(idx + 1).trim());
  }
};

const callMaybeAsync = (fn, ...args) =>
  new Promise((resolve) => {
    let settled = false;
    const done = (v) => { if (!settled) { settled = true; resolve(v); } };
    try {
      const out = fn(...args, (err, val) => done(err ? null : val));
      if (out && typeof out.then === 'function') out.then(done).catch(() => done(null));
    } catch { done(null); }
  });

async function collectCookies(jar, captured) {
  const map = new Map(captured);
  if (!jar) return map;

  const host = new URL(BASE_URL).hostname;
  const accept = (c) => {
    if (!c?.key) return;
    const domain = String(c.domain || '').replace(/^\./, '');
    if (!domain || host === domain || host.endsWith(`.${domain}`)) map.set(c.key, c.value);
  };

  // ۱) jar.getAllCookies (نسخه‌های جدید)
  if (typeof jar.getAllCookies === 'function') {
    const all = await callMaybeAsync(jar.getAllCookies.bind(jar));
    if (Array.isArray(all)) all.forEach(accept);
  }

  // ۲) jar.store.getAllCookies (نسخه‌های قدیمی‌تر)
  if (map.size === 0 && jar.store && typeof jar.store.getAllCookies === 'function') {
    const all = await callMaybeAsync(jar.store.getAllCookies.bind(jar.store));
    if (Array.isArray(all)) all.forEach(accept);
  }

  // ۳) getCookieString روی چند مسیر
  if (map.size === 0 && typeof jar.getCookieString === 'function') {
    for (const url of [BASE_URL, `${BASE_URL}/Barname`, URLS_HIST.HISTORY_PAGE]) {
      const str = await callMaybeAsync(jar.getCookieString.bind(jar), url);
      if (typeof str === 'string') parseCookieString(str, map);
    }
  }

  return map;
}

export function createTrackedClient(useAjax = false) {
  const client = createHttpClient(useAjax);
  const captured = new Map();

  client.interceptors.response.use((res) => {
    const raw = res.headers?.['set-cookie'];
    const lines = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    for (const line of lines) {
      const pair = String(line).split(';')[0];
      const idx = pair.indexOf('=');
      if (idx > 0) captured.set(pair.slice(0, idx).trim(), pair.slice(idx + 1).trim());
    }
    return res;
  });

  const serialize = async () => {
    const map = await collectCookies(client.defaults.jar, captured);
    return [...map.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  };

  const restore = async (cookieString) => {
    if (!cookieString) return;
    for (const part of String(cookieString).split('; ')) {
      const idx = part.indexOf('=');
      if (idx > 0) captured.set(part.slice(0, idx), part.slice(idx + 1));
      try {
        if (typeof client.defaults.jar?.setCookie === 'function') {
          await client.defaults.jar.setCookie(part, BASE_URL);
        }
      } catch { /* ignore */ }
    }
  };

  return { client, serialize, restore };
}

// ───────── کش ─────────
async function readCache(nc) {
  try {
    const r = await getRedis();
    const raw = await r.get(histKey(nc));
    if (!raw) return null;
    const p = JSON.parse(raw);
    return p?.cookies && p?.csrf ? p : null;
  } catch { return null; }
}

async function writeCache(nc, session) {
  const r = await getRedis();
  await r.set(histKey(nc), JSON.stringify(session), { EX: SESSION_TTL });
}

export async function dropHistorySession(nc) {
  try { const r = await getRedis(); await r.del(histKey(nc)); } catch { /* ignore */ }
}

async function probeSession(cookies) {
  const { client, restore } = createTrackedClient(false);
  await restore(cookies);
  try {
    const res = await httpGet(client, URLS_HIST.HISTORY_PAGE);
    if (res.status !== 200 || isLoginPage(res.data) || !isHistoryPage(res.data)) return null;
    const csrf = extractFromHtml(res.data, 'RequestVerificationToken');
    return csrf ? { cookies, csrf } : null;
  } catch { return null; }
}

// ───────── لاگین کامل ─────────
async function performLogin(nc, password) {
  const { client, serialize } = createTrackedClient(false);

  const pageTry = await withRetry(() => httpGet(client, URLS_HIST.LOGIN_PAGE), {
    attempts: TIMINGS.MAX_RETRIES, base: TIMINGS.RETRY_BASE_MS, cap: TIMINGS.RETRY_CAP_MS,
    label: 'HistLoginPage', shouldRetry,
  });
  const page = pageTry.value;
  if (!page || page.status !== 200) {
    throw new Error(`صفحه لاگین سامانه در دسترس نبود (Status: ${page?.status ?? 'network'}).`);
  }

  const html = page.data;
  const csrf = extractFromHtml(html, 'RequestVerificationToken');
  const capText = extractFromHtml(html, 'DNTCaptchaText');
  const capToken = extractFromHtml(html, 'DNTCaptchaToken');
  const capImg = extractCaptchaImageUrl(html);
  if (!csrf || !capText || !capToken || !capImg) {
    throw new Error('توکن‌های صفحه لاگین استخراج نشد.');
  }

  const solved = await solveCaptcha(capImg, 'history-login');
  await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

  const body = new URLSearchParams({
    NationalCode: nc,
    Password: password,
    DNTCaptchaText: capText,
    DNTCaptchaInputText: solved,
    DNTCaptchaToken: capToken,
    RequestVerificationToken: csrf,
    CapType: String(CAPTCHA_TYPE),
  });

  const loginTry = await withRetry(
    () => httpPost(client, URLS_HIST.LOGIN_API, body.toString(), {
      RequestVerificationToken: csrf, Referer: URLS_HIST.LOGIN_PAGE,
    }),
    { attempts: TIMINGS.MAX_RETRIES, label: 'HistLoginPost', shouldRetry }
  );
  const res = loginTry.value;

  if (!res || res.status !== 200) {
    throw new Error(`لاگین سامانه ناموفق بود (Status: ${res?.status ?? 'network'}).`);
  }
  if (typeof res.data === 'object' && res.data?.success === false) {
    throw new Error(res.data.message || 'کد ملی یا رمز عبور سامانه اشتباه است.');
  }
  if (isLoginPage(res.data)) {
    throw new Error('کد ملی، رمز عبور یا کپچا اشتباه است.');
  }

  await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

  const histTry = await withRetry(() => httpGet(client, URLS_HIST.HISTORY_PAGE), {
    attempts: TIMINGS.MAX_RETRIES, base: TIMINGS.RETRY_BASE_MS, label: 'HistPage', shouldRetry,
  });
  const hist = histTry.value;
  const cookies = await serialize();

  const diag = {
    loginStatus: res.status,
    histStatus: hist?.status ?? null,
    histTitle: titleOf(hist?.data),
    isLogin: isLoginPage(hist?.data),
    isHistory: isHistoryPage(hist?.data),
    cookieNames: cookies ? cookies.split('; ').map((c) => c.split('=')[0]) : [],
  };
  log('Session', 'وضعیت پس از لاگین', diag, 'info');

  if (!cookies) {
    throw new Error('سامانه هیچ کوکی نشست صادر نکرد؛ لاگین انجام نشده است.');
  }
  if (!hist || hist.status !== 200) {
    throw new Error(`صفحه تاریخچه در دسترس نبود (Status: ${hist?.status ?? 'network'}).`);
  }
  if (isLoginPage(hist.data)) {
    throw new Error('سامانه به صفحه لاگین برگرداند؛ کد ملی یا رمز عبور راننده را بررسی کنید.');
  }
  if (!isHistoryPage(hist.data)) {
    throw new Error(`صفحه دریافت‌شده، صفحه تاریخچه نیست (title: "${diag.histTitle}").`);
  }

  const histCsrf = extractFromHtml(hist.data, 'RequestVerificationToken');
  if (!histCsrf) throw new Error('توکن صفحه تاریخچه یافت نشد.');

  const session = { cookies, csrf: histCsrf, savedAt: Date.now() };
  await writeCache(nc, session);
  return session;
}

export async function getHistorySession(nc, password, { force = false } = {}) {
  await connectRedis();

  if (!force) {
    const cached = await readCache(nc);
    if (cached) return cached;

    try {
      const otpRecord = await getUserRecord(nc);
      if (otpRecord?.sessionCookies) {
        const reused = await probeSession(otpRecord.sessionCookies);
        if (reused) {
          await writeCache(nc, { ...reused, savedAt: Date.now() });
          log('Session', 'نشست ربات ثبت برای تاریخچه استفاده شد', { nc }, 'info');
          return reused;
        }
      }
    } catch { /* ignore */ }
  }

  if (inflight.has(nc)) {
    log('Session', 'لاگین در جریان است؛ انتظار برای همان نشست', { nc }, 'info');
    return inflight.get(nc);
  }

  const promise = performLogin(nc, password).finally(() => inflight.delete(nc));
  inflight.set(nc, promise);
  return promise;
}