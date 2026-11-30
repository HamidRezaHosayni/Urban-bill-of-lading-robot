// ============================================================
// index.js - ماژول اصلی Barname Bot (نسخه اصلاح‌شده)
// ============================================================

import { createHttpClient, httpGet, httpPost } from './http-client.js';
import { solveCaptcha } from './captcha-handler.js';
import {
  connectRedis,
  saveUserRecord,
  getUserRecord,
  updateUserRecord,
  deleteUserRecord,
} from './redis-manager.js';
import {
  URLS,
  TIMINGS,
  CAPTCHA_TYPE,
  BASE_URL,
} from './constants.js';
import {
  getPersianDateTime,
  delay,
  getRemainingLockMinutes,
  isOtpExpired,
  extractFromHtml,
  extractCaptchaImageUrl,
  log,
} from './utils.js';

let redisConnected = false;

async function ensureRedis() {
  if (!redisConnected) {
    log('Init', 'در حال اتصال به Redis...', null, 'info');
    await connectRedis();
    redisConnected = true;
    log('Init', 'اتصال به Redis برقرار شد', null, 'success');
  }
}

// ═══════════════════════════════════════════════════════════════
// مدیریت شمارنده اسناد یتیم (Orphan Counter)
// ═══════════════════════════════════════════════════════════════

const ORPHAN_LIMIT = 2; // حداکثر تعداد اسناد یتیم مجاز

async function getOrphanCount(nationalCode) {
  try {
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    const redis = require('redis');
    const client = redis.createClient({ url: 'redis://localhost:6379' });
    await client.connect();
    const key = `barname:orphans:${nationalCode}`;
    const count = await client.get(key);
    await client.quit();
    return count ? parseInt(count) : 0;
  } catch (error) {
    log('Orphan', 'خطا در خواندن شمارنده یتیم', error.message, 'warning');
    return 0;
  }
}

async function incrementOrphanCount(nationalCode) {
  try {
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    const redis = require('redis');
    const client = redis.createClient({ url: 'redis://localhost:6379' });
    await client.connect();
    const key = `barname:orphans:${nationalCode}`;
    const newCount = await client.incr(key);
    await client.expire(key, 86400); // 24 ساعت TTL
    await client.quit();
    log('Orphan', `شمارنده یتیم افزایش یافت`, {
      nationalCode,
      newCount,
      limit: ORPHAN_LIMIT,
    }, 'warning');
    return newCount;
  } catch (error) {
    log('Orphan', 'خطا در افزایش شمارنده یتیم', error.message, 'error');
    return 0;
  }
}

async function resetOrphanCount(nationalCode) {
  try {
    const { createRequire } = await import('module');
    const require = createRequire(import.meta.url);
    const redis = require('redis');
    const client = redis.createClient({ url: 'redis://localhost:6379' });
    await client.connect();
    const key = `barname:orphans:${nationalCode}`;
    await client.del(key);
    await client.quit();
    log('Orphan', `شمارنده یتیم ریست شد`, { nationalCode }, 'success');
  } catch (error) {
    log('Orphan', 'خطا در ریست شمارنده یتیم', error.message, 'error');
  }
}

// ═══════════════════════════════════════════════════════════════
// استخراج کوکی‌ها از CookieJar
// ═══════════════════════════════════════════════════════════════

async function extractCookies(client, url = BASE_URL) {
  let cookiesString = '';
  try {
    const cookieJar = client.defaults.jar;
    if (cookieJar && typeof cookieJar.getCookieString === 'function') {
      cookiesString = await cookieJar.getCookieString(url);
    }
  } catch (error) {
    log('Cookies', 'خطا در استخراج کوکی‌ها', error.message, 'warning');
  }
  return cookiesString;
}

// ═══════════════════════════════════════════════════════════════
// اعتبارسنجی داده‌های ورودی
// ═══════════════════════════════════════════════════════════════

function validateBarnameData(barnameData) {
  const requiredFields = [
    { field: 'senderFirstName', label: 'نام فرستنده' },
    { field: 'senderLastName', label: 'نام خانوادگی فرستنده' },
    { field: 'senderMobile', label: 'موبایل فرستنده' },
    { field: 'senderNationalCode', label: 'کد ملی فرستنده' },
    { field: 'receiverFirstName', label: 'نام گیرنده' },
    { field: 'receiverLastName', label: 'نام خانوادگی گیرنده' },
    { field: 'receiverMobile', label: 'موبایل گیرنده' },
    { field: 'receiverNationalCode', label: 'کد ملی گیرنده' },
    { field: 'driverNationalCode', label: 'کد ملی راننده' },
    { field: 'sourceAddress', label: 'آدرس مبدأ' },
    { field: 'sourceCityName', label: 'شهر مبدأ' },
    { field: 'sourceLatM', label: 'عرض جغرافیایی مبدأ' },
    { field: 'sourceLonM', label: 'طول جغرافیایی مبدأ' },
    { field: 'DestinationAddress', label: 'آدرس مقصد' },
    { field: 'DestinationCityName', label: 'شهر مقصد' },
    { field: 'destLatM', label: 'عرض جغرافیایی مقصد' },
    { field: 'destLonM', label: 'طول جغرافیایی مقصد' },
    { field: 't1', label: 'بخش اول پلاک (t1)' },
    { field: 't2', label: 'بخش دوم پلاک (t2)' },
    { field: 't3', label: 'بخش سوم پلاک (t3)' },
    { field: 't4', label: 'بخش چهارم پلاک (t4)' },
    { field: 'rent', label: 'مبلغ کرایه' },
    { field: 'value', label: 'ارزش بار' },
    { field: 'loadList', label: 'لیست کالاها' },
  ];

  const missingRequired = [];

  for (const { field, label } of requiredFields) {
    if (barnameData[field] === undefined || barnameData[field] === null || barnameData[field] === '') {
      missingRequired.push(label);
    }
  }

  return {
    valid: missingRequired.length === 0,
    missingRequired,
  };
}

// ═══════════════════════════════════════════════════════════════
// فانکشن ۱: ثبت اولیه
// ═══════════════════════════════════════════════════════════════

export async function registerInitial(userData) {
  log('registerInitial', '═══════════════════════════════════════', null, 'info');
  log('registerInitial', 'شروع فرآیند ثبت اولیه', null, 'info');

  try {
    await ensureRedis();

    const { nationalCode, password, barnameData } = userData;

    log('registerInitial', 'بررسی ورودی‌ها', {
      hasNationalCode: !!nationalCode,
      hasPassword: !!password,
      hasBarnameData: !!barnameData,
    }, 'info');

    if (!nationalCode || !password || !barnameData) {
      log('registerInitial', 'ورودی‌ها ناقص هستند', null, 'error');
      return {
        success: false,
        error: {
          stage: 'validation',
          message: 'اطلاعات ورودی ناقص است.',
        },
      };
    }

    // ─────────────────────────────────────────────
    // اعتبارسنجی فیلدهای بارنامه
    // ─────────────────────────────────────────────
    log('registerInitial', 'اعتبارسنجی فیلدهای بارنامه', null, 'info');
    const validation = validateBarnameData(barnameData);

    if (!validation.valid) {
      log('registerInitial', 'فیلدهای ضروری وجود ندارند', {
        missingFields: validation.missingRequired,
      }, 'error');

      return {
        success: false,
        error: {
          stage: 'validation',
          message: 'فیلدهای ضروری زیر وجود ندارند. لطفاً آن‌ها را به barnameData اضافه کنید:',
          missingFields: validation.missingRequired,
        },
      };
    }

    log('registerInitial', 'اعتبارسنجی با موفقیت انجام شد', null, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۱: بررسی وجود کاربر در Redis (منطق اصلاح‌شده)
    // ─────────────────────────────────────────────
    log('registerInitial', 'مرحله ۱: بررسی وجود کاربر در Redis', { nationalCode }, 'info');
    const existingRecord = await getUserRecord(nationalCode);

    if (existingRecord) {
      log('registerInitial', 'کاربر در Redis یافت شد', {
        status: existingRecord.status,
        isLocked: existingRecord.isLocked,
      }, 'warning');

      const isLocked = existingRecord.isLocked === true || existingRecord.isLocked === 'true';
      const status = existingRecord.status;

      // حالت ۱: کاربر قفل است (به هر دلیلی)
      if (isLocked) {
        const lockedAt = parseInt(existingRecord.lockedAt);
        const lockDuration = parseInt(existingRecord.lockDuration) || TIMINGS.LOCK_DURATION_MINUTES;
        const remainingMinutes = getRemainingLockMinutes(lockedAt, lockDuration);

        if (remainingMinutes > 0) {
          log('registerInitial', `کاربر قفل است - ${remainingMinutes} دقیقه باقی‌مانده`, {
            lockReason: existingRecord.lockReason,
          }, 'error');
          return {
            success: false,
            error: {
              stage: 'locked',
              message: `کاربر به مدت ${remainingMinutes} دقیقه قفل است.`,
              remainingLockMinutes: remainingMinutes,
              lockReason: existingRecord.lockReason,
            },
          };
        } else {
          // قفل منقضی شده
          if (status === 'expired_pending') {
            // ✅ اصلاح ۲: بررسی شمارنده اسناد یتیم
            const orphanCount = await getOrphanCount(nationalCode);
            log('registerInitial', 'بررسی شمارنده اسناد یتیم', { orphanCount, limit: ORPHAN_LIMIT }, 'info');

            if (orphanCount >= ORPHAN_LIMIT) {
              log('registerInitial', 'تعداد اسناد یتیم از حد مجاز بیشتر است', {
                orphanCount,
                limit: ORPHAN_LIMIT,
              }, 'error');
              return {
                success: false,
                error: {
                  stage: 'orphan_limit',
                  message: `شما ${orphanCount} سند تأیید نشده دارید. خطر مسدودی حساب! لطفاً ابتدا اسناد قبلی را در سایت بررسی/لغو کنید.`,
                  orphanCount,
                  limit: ORPHAN_LIMIT,
                },
              };
            }

            // اجازه ثبت جدید با افزایش شمارنده یتیم
            log('registerInitial', 'اجازه ثبت جدید با وجود سند یتیم قبلی', { orphanCount }, 'warning');
            await deleteUserRecord(nationalCode);
          } else {
            // قفل‌های دیگر منقضی شده‌اند
            log('registerInitial', 'قفل منقضی شده - پاک کردن رکورد قدیمی', null, 'warning');
            await deleteUserRecord(nationalCode);
          }
        }
      }

      // حالت ۲: کاربر در حال ثبت است (OTP ارسال شده ولی منقضی نشده)
      if (status === 'pending_otp' && !isLocked) {
        const otpSentAt = parseInt(existingRecord.otpSentAt);
        if (otpSentAt && !isOtpExpired(otpSentAt, TIMINGS.OTP_VALIDITY_MINUTES)) {
          const remainingOtpMinutes = Math.ceil(
            ((otpSentAt + TIMINGS.OTP_VALIDITY_MINUTES * 60 * 1000) - Date.now()) / 60000
          );
          log('registerInitial', `کاربر در حال ثبت است - ${remainingOtpMinutes} دقیقه تا انقضای OTP`, null, 'warning');
          return {
            success: false,
            error: {
              stage: 'pending_otp',
              message: `کاربر در حال ثبت است و ${remainingOtpMinutes} دقیقه تا انقضای OTP باقی مانده است.`,
              remainingOtpMinutes,
            },
          };
        } else {
          // ✅ اصلاح ۱: OTP منقضی شده - قفل کردن به جای پاک کردن
          log('registerInitial', 'OTP منقضی شده - قفل کردن کاربر و تغییر وضعیت به expired_pending', null, 'warning');

          await updateUserRecord(nationalCode, {
            isLocked: true,
            lockReason: 'otp_expired',
            lockedAt: String(Date.now()),
            lockDuration: String(TIMINGS.LOCK_DURATION_MINUTES),
            status: 'expired_pending',
          });

          return {
            success: false,
            error: {
              stage: 'otp_expired',
              message: 'کد OTP منقضی شده است. سند قبلی شما روی سرور در انتظار است. لطفاً ابتدا آن را در سایت بررسی/لغو کنید. کاربر به مدت ۱۵ دقیقه قفل است.',
              lockDuration: TIMINGS.LOCK_DURATION_MINUTES,
              suggestion: 'پس از ۱۵ دقیقه می‌توانید دوباره تلاش کنید. اگر شمارنده اسناد یتیم شما به ۲ برسد، حساب شما مسدود خواهد شد.',
            },
          };
        }
      }

      // حالت ۳: قبلاً تکمیل شده
      if (status === 'completed') {
        log('registerInitial', 'کاربر قبلاً بارنامه را ثبت کرده است', null, 'warning');
        return {
          success: false,
          error: {
            stage: 'already_completed',
            message: 'این کاربر قبلاً بارنامه خود را ثبت کرده است.',
          },
        };
      }
    } else {
      log('registerInitial', 'کاربر جدید - ادامه فرآیند', null, 'success');
    }

    // ─────────────────────────────────────────────
    // مرحله ۲: لاگین با Retry Logic
    // ─────────────────────────────────────────────
    log('registerInitial', 'مرحله ۲: شروع فرآیند لاگین', null, 'info');

    const client = createHttpClient(false);

    let loginPageResponse;
    let loginAttempt = 0;
    const maxRetries = TIMINGS.MAX_RETRIES;

    while (loginAttempt < maxRetries) {
      loginAttempt++;
      log('registerInitial', `تلاش شماره ${loginAttempt} از ${maxRetries} برای دریافت صفحه لاگین`, null, 'info');

      try {
        loginPageResponse = await httpGet(client, URLS.LOGIN_PAGE);

        if (loginPageResponse.status === 200) {
          log('registerInitial', 'صفحه لاگین با موفقیت دریافت شد', null, 'success');
          break;
        } else if (loginPageResponse.status === 503 || loginPageResponse.status === 408) {
          log('registerInitial', `خطای ${loginPageResponse.status} - سرور در دسترس نیست`, null, 'warning');
          if (loginAttempt < maxRetries) {
            log('registerInitial', `انتظار ${TIMINGS.RETRY_DELAY_MS / 1000} ثانیه قبل از تلاش مجدد...`, null, 'info');
            await delay(TIMINGS.RETRY_DELAY_MS);
          } else {
            log('registerInitial', 'تمام تلاش‌ها برای دریافت صفحه لاگین ناموفق بود', null, 'error');
            return {
              success: false,
              error: {
                stage: 'login_page',
                message: `سرور بعد از ${maxRetries} تلاش در دسترس نبود. لطفاً بعداً دوباره تلاش کنید.`,
                serverResponse: loginPageResponse.data,
              },
            };
          }
        } else {
          log('registerInitial', `خطا در دریافت صفحه لاگین - Status: ${loginPageResponse.status}`, null, 'error');
          return {
            success: false,
            error: {
              stage: 'login_page',
              message: `خطا در دریافت صفحه لاگین - Status: ${loginPageResponse.status}`,
              serverResponse: loginPageResponse.data,
            },
          };
        }
      } catch (error) {
        log('registerInitial', `خطا در درخواست GET صفحه لاگین: ${error.message}`, null, 'error');
        if (loginAttempt < maxRetries) {
          await delay(TIMINGS.RETRY_DELAY_MS);
        } else {
          throw error;
        }
      }
    }

    const loginHtml = loginPageResponse.data;
    log('registerInitial', 'صفحه لاگین با موفقیت دریافت شد', {
      htmlLength: typeof loginHtml === 'string' ? loginHtml.length : 'object',
    }, 'success');

    // استخراج توکن‌ها
    log('registerInitial', 'استخراج توکن‌ها از HTML', null, 'info');
    const loginCsrfToken = extractFromHtml(loginHtml, 'RequestVerificationToken');
    const loginCaptchaText = extractFromHtml(loginHtml, 'DNTCaptchaText');
    const loginCaptchaToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
    const loginCaptchaImageUrl = extractCaptchaImageUrl(loginHtml);

    log('registerInitial', 'نتایج استخراج توکن‌ها', {
      csrfToken: loginCsrfToken ? `${loginCsrfToken.substring(0, 20)}...` : 'NOT_FOUND',
      captchaText: loginCaptchaText ? `${loginCaptchaText.substring(0, 20)}...` : 'NOT_FOUND',
      captchaToken: loginCaptchaToken ? `${loginCaptchaToken.substring(0, 20)}...` : 'NOT_FOUND',
      captchaImageUrl: loginCaptchaImageUrl || 'NOT_FOUND',
    }, 'info');

    if (!loginCsrfToken || !loginCaptchaText || !loginCaptchaToken || !loginCaptchaImageUrl) {
      log('registerInitial', 'استخراج توکن‌ها ناموفق بود', {
        missing: {
          csrfToken: !loginCsrfToken,
          captchaText: !loginCaptchaText,
          captchaToken: !loginCaptchaToken,
          captchaImageUrl: !loginCaptchaImageUrl,
        },
      }, 'error');

      return {
        success: false,
        error: {
          stage: 'login_page',
          message: 'استخراج توکن‌های صفحه لاگین ناموفق بود.',
        },
      };
    }

    log('registerInitial', 'تمام توکن‌ها با موفقیت استخراج شدند', null, 'success');

    // حل کپچا
    log('registerInitial', 'مرحله ۲.۱: حل کپچای لاگین', null, 'info');
    const solvedLoginCaptcha = await solveCaptcha(loginCaptchaImageUrl, 'login');
    log('registerInitial', 'کپچای لاگین حل شد', { answer: solvedLoginCaptcha }, 'success');

    await delay(TIMINGS.REQUEST_DELAY_MS);

    // ارسال درخواست لاگین
    log('registerInitial', 'مرحله ۲.۲: ارسال درخواست POST لاگین', {
      url: URLS.LOGIN_API,
      nationalCodeLength: nationalCode.length,
      hasPassword: !!password,
    }, 'request');

    const loginPayload = new URLSearchParams({
      NationalCode: nationalCode,
      Password: password,
      DNTCaptchaText: loginCaptchaText,
      DNTCaptchaInputText: solvedLoginCaptcha,
      DNTCaptchaToken: loginCaptchaToken,
      RequestVerificationToken: loginCsrfToken,
      CapType: String(CAPTCHA_TYPE),
    });

    log('registerInitial', 'Payload لاگین', {
      NationalCode: nationalCode,
      Password: '***',
      DNTCaptchaText: loginCaptchaText.substring(0, 20) + '...',
      DNTCaptchaInputText: solvedLoginCaptcha,
      DNTCaptchaToken: loginCaptchaToken.substring(0, 20) + '...',
      CapType: CAPTCHA_TYPE,
    }, 'info');

    const loginResponse = await httpPost(client, URLS.LOGIN_API, loginPayload.toString(), {
      'RequestVerificationToken': loginCsrfToken,
      'Referer': URLS.LOGIN_PAGE,
    });

    log('registerInitial', 'پاسخ لاگین دریافت شد', {
      status: loginResponse.status,
      statusText: loginResponse.statusText,
      contentType: loginResponse.headers['content-type'],
    }, 'info');

    if (loginResponse.status !== 200) {
      log('registerInitial', `خطا در لاگین - Status: ${loginResponse.status}`, null, 'error');
      return {
        success: false,
        error: {
          stage: 'login',
          message: `لاگین ناموفق بود - Status: ${loginResponse.status}`,
          serverResponse: loginResponse.data,
        },
      };
    }

    const loginData = loginResponse.data;
    log('registerInitial', 'بررسی محتوای پاسخ لاگین', {
      dataType: typeof loginData,
      dataLength: typeof loginData === 'string' ? loginData.length : 'object',
    }, 'info');

    // بررسی اینکه آیا لاگین موفق بوده
    if (typeof loginData === 'object' && loginData !== null) {
      if (loginData.success === true) {
        log('registerInitial', 'لاگین با موفقیت انجام شد (JSON)', loginData, 'success');
      } else {
        log('registerInitial', 'لاگین ناموفق - سرور JSON خطا برگرداند', loginData, 'error');
        return {
          success: false,
          error: {
            stage: 'login',
            message: loginData.message || 'لاگین ناموفق بود',
            serverResponse: loginData,
          },
        };
      }
    } else if (typeof loginData === 'string') {
      if (loginData.includes('ورود به سامانه')) {
        log('registerInitial', 'لاگین ناموفق - هنوز در صفحه لاگین هستیم', null, 'error');
        return {
          success: false,
          error: {
            stage: 'login',
            message: 'لاگین ناموفق بود. کد ملی، رمز عبور یا کپچا اشتباه است.',
          },
        };
      }
      log('registerInitial', 'لاگین موفق - دریافت صفحه جدید', null, 'success');
    }

    await delay(TIMINGS.REQUEST_DELAY_MS);

    // ─────────────────────────────────────────────
    // مرحله ۳: دریافت صفحه فرم با Retry Logic
    // ─────────────────────────────────────────────
    log('registerInitial', 'مرحله ۳: دریافت صفحه فرم بارنامه', { url: URLS.FORM_PAGE }, 'info');

    let formPageResponse;
    let formAttempt = 0;

    while (formAttempt < maxRetries) {
      formAttempt++;
      log('registerInitial', `تلاش شماره ${formAttempt} از ${maxRetries} برای دریافت صفحه فرم`, null, 'info');

      try {
        formPageResponse = await httpGet(client, URLS.FORM_PAGE);

        if (formPageResponse.status === 200) {
          log('registerInitial', 'صفحه فرم با موفقیت دریافت شد', null, 'success');
          break;
        } else if (formPageResponse.status === 503 || formPageResponse.status === 408) {
          log('registerInitial', `خطای ${formPageResponse.status} - سرور در دسترس نیست`, null, 'warning');
          if (formAttempt < maxRetries) {
            log('registerInitial', `انتظار ${TIMINGS.RETRY_DELAY_MS / 1000} ثانیه قبل از تلاش مجدد...`, null, 'info');
            await delay(TIMINGS.RETRY_DELAY_MS);
          } else {
            log('registerInitial', 'تمام تلاش‌ها برای دریافت صفحه فرم ناموفق بود', null, 'error');
            return {
              success: false,
              error: {
                stage: 'form_page',
                message: `سرور بعد از ${maxRetries} تلاش در دسترس نبود.`,
                serverResponse: formPageResponse.data,
              },
            };
          }
        } else {
          log('registerInitial', `خطا در دریافت صفحه فرم - Status: ${formPageResponse.status}`, null, 'error');
          return {
            success: false,
            error: {
              stage: 'form_page',
              message: `خطا در دریافت صفحه فرم - Status: ${formPageResponse.status}`,
            },
          };
        }
      } catch (error) {
        log('registerInitial', `خطا در درخواست GET صفحه فرم: ${error.message}`, null, 'error');
        if (formAttempt < maxRetries) {
          await delay(TIMINGS.RETRY_DELAY_MS);
        } else {
          throw error;
        }
      }
    }

    const formHtml = formPageResponse.data;
    log('registerInitial', 'صفحه فرم با موفقیت دریافت شد', {
      htmlLength: typeof formHtml === 'string' ? formHtml.length : 'object',
    }, 'success');

    // استخراج توکن‌های فرم
    log('registerInitial', 'استخراج توکن‌های فرم', null, 'info');
    const formCsrfToken = extractFromHtml(formHtml, 'RequestVerificationToken');
    const formCaptchaText = extractFromHtml(formHtml, 'DNTCaptchaText');
    const formCaptchaToken = extractFromHtml(formHtml, 'DNTCaptchaToken');
    const formCaptchaImageUrl = extractCaptchaImageUrl(formHtml);

    log('registerInitial', 'نتایج استخراج توکن‌های فرم', {
      csrfToken: formCsrfToken ? `${formCsrfToken.substring(0, 20)}...` : 'NOT_FOUND',
      captchaText: formCaptchaText ? `${formCaptchaText.substring(0, 20)}...` : 'NOT_FOUND',
      captchaToken: formCaptchaToken ? `${formCaptchaToken.substring(0, 20)}...` : 'NOT_FOUND',
      captchaImageUrl: formCaptchaImageUrl || 'NOT_FOUND',
    }, 'info');

    if (!formCsrfToken || !formCaptchaText || !formCaptchaToken || !formCaptchaImageUrl) {
      log('registerInitial', 'استخراج توکن‌های فرم ناموفق بود', null, 'error');
      return {
        success: false,
        error: {
          stage: 'form_page',
          message: 'استخراج توکن‌های صفحه فرم ناموفق بود.',
        },
      };
    }

    log('registerInitial', 'تمام توکن‌های فرم استخراج شدند', null, 'success');

    // حل کپچای فرم
    log('registerInitial', 'مرحله ۳.۱: حل کپچای فرم', null, 'info');
    const solvedFormCaptcha = await solveCaptcha(formCaptchaImageUrl, 'form');
    log('registerInitial', 'کپچای فرم حل شد', { answer: solvedFormCaptcha }, 'success');

    await delay(TIMINGS.REQUEST_DELAY_MS);

    // ─────────────────────────────────────────────
    // مرحله ۴: ساخت Payload
    // ─────────────────────────────────────────────
    log('registerInitial', 'مرحله ۴: ساخت Payload ثبت بارنامه', null, 'info');

    const shipmentTime = getPersianDateTime(10);
    log('registerInitial', 'زمان حمل محاسبه شد', { shipmentTime }, 'info');

    const registerPayload = new URLSearchParams({
      IsDraft: 'false',
      DestinationAddress: barnameData.DestinationAddress || '',
      DestinationCityName: barnameData.DestinationCityName || '',
      destLatM: String(barnameData.destLatM || ''),
      destLonM: String(barnameData.destLonM || ''),
      DestinationPostalCode: barnameData.DestinationPostalCode || '',
      driverNationalCode: barnameData.driverNationalCode || '',
      postRent: String(barnameData.postRent || '0'),
      preRent: String(barnameData.preRent || '0'),
      receiverFirstName: barnameData.receiverFirstName || '',
      receiverLastName: barnameData.receiverLastName || '',
      receiverMobile: barnameData.receiverMobile || '',
      receiverNationalCode: barnameData.receiverNationalCode || '',
      receiverPostalCode: barnameData.receiverPostalCode || '',
      receiverTelNumber: barnameData.receiverTelNumber || '',
      rent: String(barnameData.rent || '0'),
      senderFirstName: barnameData.senderFirstName || '',
      senderLastName: barnameData.senderLastName || '',
      senderMobile: barnameData.senderMobile || '',
      senderNationalCode: barnameData.senderNationalCode || '',
      senderPostalCode: barnameData.senderPostalCode || '',
      senderTelNumber: barnameData.senderTelNumber || '',
      sourceAddress: barnameData.sourceAddress || '',
      sourceLatM: String(barnameData.sourceLatM || ''),
      sourceLonM: String(barnameData.sourceLonM || ''),
      sourceCityName: barnameData.sourceCityName || '',
      sourcePostalCode: barnameData.sourcePostalCode || '',
      t1: String(barnameData.t1 || ''),
      t2: String(barnameData.t2 || ''),
      t3: String(barnameData.t3 || ''),
      t4: String(barnameData.t4 || ''),
      value: String(barnameData.value || '0'),
      SendSMS: barnameData.SendSMS !== false ? 'true' : 'false',
      loadList: typeof barnameData.loadList === 'string'
        ? barnameData.loadList
        : JSON.stringify(barnameData.loadList || []),
      DNTCaptchaText: formCaptchaText,
      DNTCaptchaInputText: solvedFormCaptcha,
      DNTCaptchaToken: formCaptchaToken,
      capToken: '',
      SelfDeclaredTimeOfStartShipment: shipmentTime,
      IsCompanySender: barnameData.IsCompanySender !== undefined ? String(barnameData.IsCompanySender) : 'false',
      IsCompanyReceiver: barnameData.IsCompanyReceiver !== undefined ? String(barnameData.IsCompanyReceiver) : 'false',
    });

    log('registerInitial', 'Payload ساخته شد', {
      totalFields: Array.from(registerPayload.entries()).length,
      shipmentTime,
      t1: barnameData.t1,
      t2: barnameData.t2,
      t3: barnameData.t3,
      t4: barnameData.t4,
      sourceCity: barnameData.sourceCityName,
      destCity: barnameData.DestinationCityName,
    }, 'info');

    // ─────────────────────────────────────────────
    // مرحله ۵: ارسال درخواست ثبت با Retry Logic
    // ─────────────────────────────────────────────
    log('registerInitial', 'مرحله ۵: ارسال درخواست POST ثبت بارنامه', {
      url: URLS.REGISTER_API,
    }, 'request');

    let registerResponse;
    let registerAttempt = 0;

    while (registerAttempt < maxRetries) {
      registerAttempt++;
      log('registerInitial', `تلاش شماره ${registerAttempt} از ${maxRetries} برای ثبت بارنامه`, null, 'info');

      try {
        registerResponse = await httpPost(client, URLS.REGISTER_API, registerPayload.toString(), {
          'RequestVerificationToken': formCsrfToken,
          'Referer': URLS.FORM_PAGE,
        });

        if (registerResponse.status === 200) {
          log('registerInitial', 'پاسخ ثبت بارنامه دریافت شد', {
            status: registerResponse.status,
            statusText: registerResponse.statusText,
          }, 'success');
          break;
        } else if (registerResponse.status === 503 || registerResponse.status === 408) {
          log('registerInitial', `خطای ${registerResponse.status} - سرور در دسترس نیست`, null, 'warning');
          if (registerAttempt < maxRetries) {
            log('registerInitial', `انتظار ${TIMINGS.RETRY_DELAY_MS / 1000} ثانیه قبل از تلاش مجدد...`, null, 'info');
            await delay(TIMINGS.RETRY_DELAY_MS);
          } else {
            log('registerInitial', 'تمام تلاش‌ها برای ثبت بارنامه ناموفق بود', null, 'error');
            return {
              success: false,
              error: {
                stage: 'register',
                message: `سرور بعد از ${maxRetries} تلاش در دسترس نبود.`,
                serverResponse: registerResponse.data,
              },
            };
          }
        } else {
          log('registerInitial', `خطا در ثبت بارنامه - Status: ${registerResponse.status}`, null, 'error');
          return {
            success: false,
            error: {
              stage: 'register',
              message: `خطا در ارسال درخواست ثبت بارنامه - Status: ${registerResponse.status}`,
              serverResponse: registerResponse.data,
            },
          };
        }
      } catch (error) {
        log('registerInitial', `خطا در درخواست POST ثبت: ${error.message}`, null, 'error');
        if (registerAttempt < maxRetries) {
          await delay(TIMINGS.RETRY_DELAY_MS);
        } else {
          throw error;
        }
      }
    }

    const registerData = registerResponse.data;
    let parsedRegister;

    if (typeof registerData === 'string') {
      try {
        parsedRegister = JSON.parse(registerData);
      } catch {
        log('registerInitial', 'پاسخ سرور JSON معتبر نیست', { data: registerData.substring(0, 200) }, 'error');
        return {
          success: false,
          error: {
            stage: 'register',
            message: 'پاسخ سرور قابل تحلیل نیست.',
            serverResponse: registerData,
          },
        };
      }
    } else {
      parsedRegister = registerData;
    }

    log('registerInitial', 'پاسخ سرور پارس شد', {
      success: parsedRegister.success,
      message: parsedRegister.message,
      resultCode: parsedRegister.data?.resultCode,
    }, 'info');

    if (!parsedRegister.success) {
      log('registerInitial', 'ثبت بارنامه ناموفق بود', {
        message: parsedRegister.message,
        data: parsedRegister.data,
      }, 'error');

      // بررسی خطای مسدودی حساب
      if (parsedRegister.message && parsedRegister.message.includes('مسدود')) {
        log('registerInitial', '⚠️ حساب کاربری مسدود شده است!', null, 'error');
      }

      return {
        success: false,
        error: {
          stage: 'register',
          message: parsedRegister.message || 'ثبت بارنامه ناموفق بود.',
          serverResponse: parsedRegister,
        },
      };
    }

    const innerData = parsedRegister.data;
    if (!innerData || innerData.resultCode !== 200) {
      log('registerInitial', 'resultCode != 200', {
        resultCode: innerData?.resultCode,
        resultMessage: innerData?.resultMessage,
      }, 'error');

      // بررسی خطای مسدودی حساب
      if (innerData?.resultMessage && innerData.resultMessage.includes('مسدود')) {
        log('registerInitial', '⚠️ حساب کاربری مسدود شده است!', null, 'error');
      }

      return {
        success: false,
        error: {
          stage: 'register',
          message: innerData?.resultMessage || 'خطا در ثبت بارنامه.',
          serverResponse: parsedRegister,
        },
      };
    }

    log('registerInitial', 'ثبت بارنامه با resultCode 200 موفق بود', null, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۶: ذخیره در Redis (با کوکی‌های اصلاح‌شده)
    // ─────────────────────────────────────────────
    const documentId = innerData.obj?.id;
    const isOtpNeeded = innerData.obj?.isOtpNeeded;

    log('registerInitial', 'اطلاعات پاسخ', {
      documentId,
      isOtpNeeded,
    }, 'info');

    if (!documentId) {
      log('registerInitial', 'documentId دریافت نشد', null, 'error');
      return {
        success: false,
        error: {
          stage: 'register',
          message: 'شناسه سند از سرور دریافت نشد.',
          serverResponse: parsedRegister,
        },
      };
    }

    // ✅ استخراج کوکی‌ها با متد صحیح
    const cookiesString = await extractCookies(client, BASE_URL);

    log('registerInitial', 'کوکی‌های Session', {
      cookiesString: cookiesString ? `${cookiesString.substring(0, 50)}...` : 'EMPTY',
      cookiesLength: cookiesString.length,
    }, 'info');

    if (!cookiesString) {
      log('registerInitial', '⚠️ کوکی‌ها خالی هستند - ممکن است verifyOtp کار نکند', null, 'warning');
    }

    const recordData = {
      nationalCode,
      mobile: barnameData.senderMobile || barnameData.receiverMobile || '',
      documentId: String(documentId),
      sessionCookies: cookiesString,
      formCsrfToken,
      capType: String(CAPTCHA_TYPE),
      isLocked: false,
      lockReason: '',
      lockedAt: '',
      lockDuration: '',
      otpSentAt: String(Date.now()),
      otpValidityMinutes: String(TIMINGS.OTP_VALIDITY_MINUTES),
      createdAt: String(Date.now()),
      status: 'pending_otp',
    };

    log('registerInitial', 'ذخیره رکورد در Redis', {
      nationalCode,
      documentId,
      status: 'pending_otp',
    }, 'info');

    await saveUserRecord(nationalCode, recordData);

    log('registerInitial', '═══════════════════════════════════════', null, 'info');
    log('registerInitial', 'فرآیند ثبت اولیه با موفقیت تکمیل شد', {
      documentId,
      isOtpNeeded,
    }, 'success');

    return {
      success: true,
      message: 'ثبت اولیه موفقیت‌آمیز بود. پیامک ارسال شد.',
      data: {
        documentId: String(documentId),
        isOtpNeeded,
        otpValidityMinutes: TIMINGS.OTP_VALIDITY_MINUTES,
      },
    };

  } catch (error) {
    log('registerInitial', 'خطای غیرمنتظره', {
      message: error.message,
      stack: error.stack,
      code: error.code,
      response: error.response ? {
        status: error.response.status,
        statusText: error.response.statusText,
        data: typeof error.response.data === 'string' ? error.response.data.substring(0, 500) : error.response.data,
      } : null,
    }, 'error');

    return {
      success: false,
      error: {
        stage: 'unexpected',
        message: `خطای غیرمنتظره: ${error.message}`,
        details: error.response ? {
          status: error.response.status,
          data: typeof error.response.data === 'string' ? error.response.data.substring(0, 500) : error.response.data,
        } : null,
      },
    };
  }
}

// ═══════════════════════════════════════════════════════════════
// فانکشن ۲: تأیید OTP
// ═══════════════════════════════════════════════════════════════

export async function verifyOtp(otpData) {
  log('verifyOtp', '═══════════════════════════════════════', null, 'info');
  log('verifyOtp', 'شروع فرآیند تأیید OTP', null, 'info');

  try {
    await ensureRedis();

    const { nationalCode, mobile, code } = otpData;

    log('verifyOtp', 'بررسی ورودی‌ها', {
      hasNationalCode: !!nationalCode,
      hasMobile: !!mobile,
      hasCode: !!code,
      codeLength: code?.length,
    }, 'info');

    if (!nationalCode || !code) {
      log('verifyOtp', 'ورودی‌ها ناقص هستند', null, 'error');
      return {
        success: false,
        error: {
          stage: 'validation',
          message: 'nationalCode و code الزامی هستند.',
        },
      };
    }

    // ─────────────────────────────────────────────
    // مرحله ۱: بررسی Redis
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۱: بررسی وجود کاربر در Redis', { nationalCode }, 'info');
    const record = await getUserRecord(nationalCode);

    if (!record) {
      log('verifyOtp', 'کاربر در Redis یافت نشد', null, 'error');
      return {
        success: false,
        error: {
          stage: 'not_found',
          message: 'کاربر با این مشخصات در سیستم ثبت نشده است. ابتدا درخواست ثبت ارسال کنید.',
        },
      };
    }

    log('verifyOtp', 'رکورد کاربر یافت شد', {
      status: record.status,
      isLocked: record.isLocked,
      documentId: record.documentId,
    }, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۲: بررسی قفل
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۲: بررسی وضعیت قفل', null, 'info');
    const isLocked = record.isLocked === true || record.isLocked === 'true';

    if (isLocked) {
      const lockedAt = parseInt(record.lockedAt);
      const lockDuration = parseInt(record.lockDuration) || TIMINGS.LOCK_DURATION_MINUTES;
      const remainingMinutes = getRemainingLockMinutes(lockedAt, lockDuration);

      if (remainingMinutes > 0) {
        log('verifyOtp', `کاربر قفل است - ${remainingMinutes} دقیقه باقی‌مانده`, {
          lockReason: record.lockReason,
        }, 'error');
        return {
          success: false,
          error: {
            stage: 'locked',
            message: `کاربر به مدت ${remainingMinutes} دقیقه قفل است.`,
            remainingLockMinutes: remainingMinutes,
            lockReason: record.lockReason,
          },
        };
      } else {
        log('verifyOtp', 'قفل منقضی شده - پاک کردن رکورد', null, 'warning');
        await deleteUserRecord(nationalCode);
        return {
          success: false,
          error: {
            stage: 'lock_expired',
            message: 'قفل کاربر منقضی شده است. لطفاً دوباره درخواست ثبت ارسال کنید.',
          },
        };
      }
    }

    log('verifyOtp', 'کاربر قفل نیست - ادامه فرآیند', null, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۳: بررسی اعتبار OTP
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۳: بررسی اعتبار OTP', null, 'info');
    const otpSentAt = parseInt(record.otpSentAt);
    const otpValidity = parseInt(record.otpValidityMinutes) || TIMINGS.OTP_VALIDITY_MINUTES;

    log('verifyOtp', 'اطلاعات OTP', {
      otpSentAt: new Date(otpSentAt).toISOString(),
      otpValidity,
      isExpired: isOtpExpired(otpSentAt, otpValidity),
    }, 'info');

    if (isOtpExpired(otpSentAt, otpValidity)) {
      log('verifyOtp', 'OTP منقضی شده است', null, 'error');

      // ✅ اصلاح ۱: به جای پاک کردن، قفل کردن و تغییر وضعیت
      await updateUserRecord(nationalCode, {
        isLocked: true,
        lockReason: 'otp_expired',
        lockedAt: String(Date.now()),
        lockDuration: String(TIMINGS.LOCK_DURATION_MINUTES),
        status: 'expired_pending',
      });

      // ✅ اصلاح ۲: افزایش شمارنده یتیم
      const newOrphanCount = await incrementOrphanCount(nationalCode);

      return {
        success: false,
        error: {
          stage: 'otp_expired',
          message: 'کد OTP منقضی شده است. کاربر به مدت ۱۵ دقیقه قفل است.',
          lockDuration: TIMINGS.LOCK_DURATION_MINUTES,
          orphanCount: newOrphanCount,
          orphanLimit: ORPHAN_LIMIT,
          warning: newOrphanCount >= ORPHAN_LIMIT
            ? '⚠️ تعداد اسناد یتیم شما به حد مجاز رسید. خطر مسدودی حساب!'
            : `تعداد اسناد یتیم: ${newOrphanCount} از ${ORPHAN_LIMIT}`,
        },
      };
    }

    log('verifyOtp', 'OTP معتبر است - ادامه فرآیند', null, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۴: ارسال OTP به سرور
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۴: ایجاد کلاینت HTTP و بازسازی کوکی‌ها', null, 'info');
    const client = createHttpClient(true);

    if (record.sessionCookies) {
      log('verifyOtp', 'بازسازی کوکی‌ها در کلاینت', {
        cookieCount: record.sessionCookies.split('; ').length,
      }, 'info');

      const cookiePairs = record.sessionCookies.split('; ');
      for (const cookie of cookiePairs) {
        try {
          client.defaults.jar.setCookieSync(cookie, BASE_URL);
        } catch (e) {
          log('verifyOtp', 'خطا در تنظیم کوکی', { cookie: cookie.substring(0, 50), error: e.message }, 'warning');
        }
      }

      log('verifyOtp', 'کوکی‌ها بازسازی شدند', null, 'success');
    } else {
      log('verifyOtp', '⚠️ کوکی‌ها در Redis ذخیره نشده بودند', null, 'warning');
    }

    const otpPayload = new URLSearchParams({
      docId: record.documentId,
      code: code,
    });

    log('verifyOtp', 'مرحله ۴.۱: ارسال درخواست POST OTP', {
      url: URLS.OTP_API,
      docId: record.documentId,
      codeLength: code.length,
    }, 'request');

    const otpResponse = await httpPost(client, URLS.OTP_API, otpPayload.toString(), {
      'RequestVerificationToken': record.formCsrfToken,
      'Referer': URLS.FORM_PAGE,
    });

    log('verifyOtp', 'پاسخ OTP دریافت شد', {
      status: otpResponse.status,
      statusText: otpResponse.statusText,
    }, 'info');

    if (otpResponse.status !== 200) {
      log('verifyOtp', `خطا در ارسال OTP - Status: ${otpResponse.status}`, null, 'error');
      return {
        success: false,
        error: {
          stage: 'otp_verification',
          message: `خطا در ارسال OTP - Status: ${otpResponse.status}`,
          serverResponse: otpResponse.data,
        },
      };
    }

    const otpDataResponse = otpResponse.data;
    let parsedOtp;

    if (typeof otpDataResponse === 'string') {
      try {
        parsedOtp = JSON.parse(otpDataResponse);
      } catch {
        log('verifyOtp', 'پاسخ OTP JSON معتبر نیست', null, 'error');
        return {
          success: false,
          error: {
            stage: 'otp_verification',
            message: 'پاسخ سرور قابل تحلیل نیست.',
            serverResponse: otpDataResponse,
          },
        };
      }
    } else {
      parsedOtp = otpDataResponse;
    }

    log('verifyOtp', 'پاسخ OTP پارس شد', {
      success: parsedOtp.success,
      resultCode: parsedOtp.data?.resultCode,
      resultMessage: parsedOtp.data?.resultMessage,
    }, 'info');

    if (!parsedOtp.success || parsedOtp.data?.resultCode !== 200) {
      log('verifyOtp', 'OTP اشتباه است - قفل کردن کاربر', {
        resultCode: parsedOtp.data?.resultCode,
        resultMessage: parsedOtp.data?.resultMessage,
      }, 'error');

      await updateUserRecord(nationalCode, {
        isLocked: true,
        lockReason: 'otp_wrong',
        lockedAt: String(Date.now()),
        lockDuration: String(TIMINGS.LOCK_DURATION_MINUTES),
        status: 'otp_wrong_locked',
      });

      return {
        success: false,
        error: {
          stage: 'otp_wrong',
          message: parsedOtp.data?.resultMessage || 'کد OTP اشتباه است.',
          lockDuration: TIMINGS.LOCK_DURATION_MINUTES,
          serverResponse: parsedOtp,
        },
      };
    }

    log('verifyOtp', 'OTP با موفقیت تأیید شد', null, 'success');

    // ─────────────────────────────────────────────
    // مرحله ۵: دریافت کد رهگیری
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۵: دریافت کد رهگیری', {
      url: URLS.TRACKING_API,
      documentId: record.documentId,
    }, 'request');

    const trackingPayload = new URLSearchParams({
      id: record.documentId,
    });

    const trackingResponse = await httpPost(client, URLS.TRACKING_API, trackingPayload.toString(), {
      'RequestVerificationToken': record.formCsrfToken,
      'Referer': URLS.FORM_PAGE,
    });

    log('verifyOtp', 'پاسخ کد رهگیری دریافت شد', {
      status: trackingResponse.status,
      data: trackingResponse.data,
    }, 'info');

    const trackingCode = trackingResponse.data;

    // ─────────────────────────────────────────────
    // مرحله ۶: به‌روزرسانی Redis و ریست شمارنده یتیم
    // ─────────────────────────────────────────────
    log('verifyOtp', 'مرحله ۶: به‌روزرسانی رکورد در Redis', {
      status: 'otp_correct_locked',
      lockDuration: TIMINGS.LOCK_DURATION_MINUTES,
    }, 'info');

    await updateUserRecord(nationalCode, {
      isLocked: true,
      lockReason: 'otp_correct',
      lockedAt: String(Date.now()),
      lockDuration: String(TIMINGS.LOCK_DURATION_MINUTES),
      status: 'otp_correct_locked',
      trackingCode: String(trackingCode || ''),
    });

    // ✅ ریست شمارنده یتیم چون OTP موفق بود
    await resetOrphanCount(nationalCode);

    log('verifyOtp', '═══════════════════════════════════════', null, 'info');
    log('verifyOtp', 'فرآیند تأیید OTP با موفقیت تکمیل شد', {
      documentId: record.documentId,
      trackingCode,
    }, 'success');

    return {
      success: true,
      message: 'بارنامه با موفقیت ثبت نهایی شد.',
      data: {
        documentId: record.documentId,
        trackingCode: String(trackingCode || ''),
        lockDuration: TIMINGS.LOCK_DURATION_MINUTES,
      },
    };

  } catch (error) {
    log('verifyOtp', 'خطای غیرمنتظره', {
      message: error.message,
      stack: error.stack,
      code: error.code,
      response: error.response ? {
        status: error.response.status,
        data: typeof error.response.data === 'string' ? error.response.data.substring(0, 500) : error.response.data,
      } : null,
    }, 'error');

    return {
      success: false,
      error: {
        stage: 'unexpected',
        message: `خطای غیرمنتظره: ${error.message}`,
        details: error.response ? {
          status: error.response.status,
          data: typeof error.response.data === 'string' ? error.response.data.substring(0, 500) : error.response.data,
        } : null,
      },
    };
  }
}

export { cleanupExpiredRecords } from './redis-manager.js';