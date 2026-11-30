// ============================================================
// utils.js - توابع کمکی
// ============================================================

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

let jalaali;
try {
  jalaali = require('jalaali-js');
} catch (e) {
  jalaali = null;
}

export function getPersianDateTime(futureMinutes = 10) {
  const now = new Date();
  const future = new Date(now.getTime() + futureMinutes * 60 * 1000);

  let year, month, day;

  if (jalaali) {
    const j = jalaali.toJalaali(future);
    year = j.jy;
    month = j.jm;
    day = j.jd;
  } else {
    const formatter = new Intl.DateTimeFormat('fa-IR-u-nu-latn', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone: 'Asia/Tehran',
    });
    const parts = formatter.formatToParts(future);
    year = parseInt(parts.find(p => p.type === 'year').value);
    month = parseInt(parts.find(p => p.type === 'month').value);
    day = parseInt(parts.find(p => p.type === 'day').value);
  }

  const hour = future.getHours().toString().padStart(2, '0');
  const minute = future.getMinutes().toString().padStart(2, '0');

  const dateStr = `${year}/${month.toString().padStart(2, '0')}/${day.toString().padStart(2, '0')}`;
  const timeStr = `${hour}:${minute}`;

  return `${dateStr}  ${timeStr}`;
}

export function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function getRemainingLockMinutes(lockedAt, lockDurationMinutes) {
  const now = Date.now();
  const unlockAt = lockedAt + (lockDurationMinutes * 60 * 1000);
  const remainingMs = unlockAt - now;
  if (remainingMs <= 0) return 0;
  return Math.ceil(remainingMs / 60000);
}

export function isOtpExpired(otpSentAt, validityMinutes) {
  const now = Date.now();
  const expireAt = otpSentAt + (validityMinutes * 60 * 1000);
  return now > expireAt;
}

export function extractFromHtml(html, id) {
  const regex = new RegExp(`id="${id}"[^>]*value="([^"]*)"`, 'i');
  const match = html.match(regex);
  return match ? match[1] : null;
}

export function extractCaptchaImageUrl(html) {
  const regex = /id="dntCaptchaImg"[^>]*src="([^"]*)"/i;
  const match = html.match(regex);
  return match ? match[1] : null;
}

export function log(stage, message, data = null, type = 'info') {
  const timestamp = new Date().toISOString();
  const icons = {
    info: 'ℹ️',
    success: '✅',
    error: '❌',
    warning: '⚠️',
    request: '🌐',
    captcha: '🔐',
    redis: '💾',
  };
  const icon = icons[type] || 'ℹ️';
  const prefix = `[${timestamp}] ${icon} [${stage}]`;

  if (type === 'error') {
    console.error(`${prefix} ${message}`);
  } else if (type === 'warning') {
    console.warn(`${prefix} ${message}`);
  } else {
    console.log(`${prefix} ${message}`);
  }

  if (data !== null) {
    if (typeof data === 'object') {
      console.log(`   📋 Data:`, JSON.stringify(data, null, 2));
    } else {
      console.log(`   📋 Data: ${data}`);
    }
  }
}