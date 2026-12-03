// ============================================================
// captcha-handler.js — قفل سراسری + retry روی timeout
// ============================================================

import mathImageReader from '../captcha/math-image-reader/index.js';
import { BASE_URL } from './constants.js';
import { log, delay } from './utils.js';

const CAPTCHA_TIMEOUT_MS = Number(process.env.CAPTCHA_TIMEOUT_MS) || 45000;
const CAPTCHA_ATTEMPTS = Number(process.env.CAPTCHA_ATTEMPTS) || 3;

// فقط یک حل کپچا در هر لحظه (جلوگیری از چند مرورگر هم‌زمان)
let captchaChain = Promise.resolve();

const isTransient = (msg = '') =>
  /PAGE_TIMEOUT|TIMEOUT|Timeout|timeout|net::|ERR_|ECONNRESET|Target closed|Navigation/i.test(msg);

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} بعد از ${ms}ms پاسخ نداد (PAGE_TIMEOUT)`)), ms);
    }),
  ]);
}

async function solveOnce(fullUrl, stage) {
  const result = await withTimeout(
    mathImageReader({ url: fullUrl, saveImages: false, saveImagesDir: 'debug-images' }),
    CAPTCHA_TIMEOUT_MS,
    'ماژول کپچا'
  );

  if (!result || result.success === false || result.result === null || result.result === undefined) {
    throw new Error(`کپچا حل نشد: ${result?.error || 'نامشخص'}`);
  }
  return result.result;
}

export async function solveCaptcha(captchaRelativeUrl, stage = 'unknown') {
  if (!captchaRelativeUrl) {
    log('Captcha', 'آدرس تصویر کپچا معتبر نیست', null, 'error');
    throw new Error('آدرس تصویر کپچا معتبر نیست.');
  }

  const fullUrl = captchaRelativeUrl.startsWith('http')
    ? captchaRelativeUrl
    : `${BASE_URL}${captchaRelativeUrl}`;

  // صف سراسری
  const task = captchaChain.then(async () => {
    let lastError;
    for (let attempt = 1; attempt <= CAPTCHA_ATTEMPTS; attempt++) {
      log('Captcha', `حل کپچا (${stage}) تلاش ${attempt}/${CAPTCHA_ATTEMPTS}`, fullUrl, 'captcha');
      try {
        const answer = await solveOnce(fullUrl, stage);
        log('Captcha', `کپچا حل شد: "${answer}"`, null, 'success');
        return answer;
      } catch (error) {
        lastError = error;
        const msg = String(error?.message || error);
        if (!isTransient(msg) || attempt === CAPTCHA_ATTEMPTS) break;
        const wait = 1500 * attempt;
        log('Captcha', `خطای گذرا، انتظار ${wait}ms`, msg, 'warning');
        await delay(wait);
      }
    }
    throw new Error(String(lastError?.message || lastError || 'کپچا حل نشد'));
  });

  // زنجیره نباید با خطا شکسته شود
  captchaChain = task.catch(() => {});
  return task;
}