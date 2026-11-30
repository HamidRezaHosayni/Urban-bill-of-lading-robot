// ============================================================
// captcha-handler.js - حل کپچا با mathImageReader
// ============================================================

import mathImageReader from '../captcha/math-image-reader/index.js';
import { BASE_URL } from './constants.js';
import { log } from './utils.js';

export async function solveCaptcha(captchaRelativeUrl, stage = 'unknown') {
  if (!captchaRelativeUrl) {
    log('Captcha', 'آدرس تصویر کپچا معتبر نیست', null, 'error');
    throw new Error('آدرس تصویر کپچا معتبر نیست.');
  }

  const fullUrl = captchaRelativeUrl.startsWith('http')
    ? captchaRelativeUrl
    : `${BASE_URL}${captchaRelativeUrl}`;

  log('Captcha', `در حال حل کپچا برای مرحله: ${stage}`, fullUrl, 'captcha');

  try {
    const result = await mathImageReader({
      url: fullUrl,
      saveImages: false,
      saveImagesDir: 'debug-images',
    });

    log('Captcha', 'پاسخ ماژول کپچا دریافت شد', {
      success: result?.success,
      result: result?.result,
      expression: result?.expression,
      error: result?.error,
    }, 'info');

    // بررسی اینکه آیا کپچا واقعاً حل شده است
    // اگر result.result برابر null باشد، یعنی کپچا حل نشده
    if (!result || result.success === false || result.result === null || result.result === undefined) {
      log('Captcha', `کپچا حل نشد - خطا: ${result?.error || 'نامشخص'}`, {
        expression: result?.expression,
        error: result?.error,
      }, 'error');
      throw new Error(`کپچا حل نشد: ${result?.error || 'نامشخص'}`);
    }

    // فقط متن کپچا را برگردان (نه کل آبجکت)
    const captchaText = result.result;
    log('Captcha', `کپچا با موفقیت حل شد: "${captchaText}"`, null, 'success');
    return captchaText;

  } catch (error) {
    // اگر خطا از throw بالا آمده باشد، همان را propagate کن
    if (error.message.includes('کپچا حل نشد')) {
      throw error;
    }
    log('Captcha', `خطا در حل کپچا`, error.message, 'error');
    throw new Error(`حل کپچا ناموفق بود: ${error.message}`);
  }
}