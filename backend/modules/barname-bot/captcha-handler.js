// ============================================================
// captcha-handler.js
// ============================================================

import mathImageReader from '../captcha/math-image-reader/index.js';
import { BASE_URL, TIMINGS } from './constants.js';
import { log } from './utils.js';

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} بعد از ${ms}ms پاسخ نداد`)), ms);
    }),
  ]);
}

export async function solveCaptcha(captchaRelativeUrl, stage = 'unknown') {
  if (!captchaRelativeUrl) throw new Error('آدرس تصویر کپچا معتبر نیست.');

  const fullUrl = captchaRelativeUrl.startsWith('http')
    ? captchaRelativeUrl
    : `${BASE_URL}${captchaRelativeUrl}`;

  log('Captcha', `حل کپچا برای ${stage}`, fullUrl, 'captcha');

  const result = await withTimeout(
    mathImageReader({ url: fullUrl, saveImages: false, saveImagesDir: 'debug-images' }),
    TIMINGS.CAPTCHA_TIMEOUT_MS,
    'ماژول کپچا'
  );

  if (!result || result.success === false || result.result === null || result.result === undefined) {
    throw new Error(`کپچا حل نشد: ${result?.error || 'نامشخص'}`);
  }

  log('Captcha', `کپچا حل شد: "${result.result}"`, null, 'success');
  return result.result;
}