// ============================================================
// index.js — قوانین واقعی سامانه
// ============================================================

import { createHttpClient, httpGet, httpPost } from './http-client.js';
import { solveCaptcha } from './captcha-handler.js';
import {
  connectRedis, saveUserRecord, getUserRecord, updateUserRecord, deleteUserRecord,
  getQuota, patchQuota, resetQuotaCounters,
} from './redis-manager.js';
import { URLS, TIMINGS, CAPTCHA_TYPE, BASE_URL } from './constants.js';
import {
  getPersianDateTime, delay, humanDelay, isOtpExpired, remainingMinutesUntil,
  extractFromHtml, extractCaptchaImageUrl, log, withRetry, botError, safeBody,
  tehranDayInfo, hoursFromNow,
} from './utils.js';

const isInfraStatus = (s) => s === 503 || s === 408 || s === 502 || s === 504;
const isNetError = (e) => ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'ENOTFOUND', 'ERR_BAD_RESPONSE'].includes(e?.code);
const shouldRetryAny = (r) => isInfraStatus(r?.status) || isNetError(r) || r?.name === 'Error';

async function extractCookies(client, url = BASE_URL) {
  try {
    const jar = client.defaults.jar;
    if (!jar) return '';
    const host = new URL(url).hostname;
    const all = await jar.getAllCookies();
    const map = new Map();
    for (const c of all) {
      const domain = String(c.domain || '').replace(/^\./, '');
      if (!domain || host === domain || host.endsWith(`.${domain}`)) map.set(c.key, `${c.key}=${c.value}`);
    }
    return [...map.values()].join('; ');
  } catch (e) {
    log('Cookies', 'خطا در استخراج کوکی', e.message, 'warning');
    return '';
  }
}

function validateBarnameData(b) {
  const required = [
    ['senderFirstName', 'نام فرستنده'], ['senderLastName', 'نام خانوادگی فرستنده'],
    ['senderMobile', 'موبایل فرستنده'], ['senderNationalCode', 'کد ملی فرستنده'],
    ['receiverFirstName', 'نام گیرنده'], ['receiverLastName', 'نام خانوادگی گیرنده'],
    ['receiverMobile', 'موبایل گیرنده'], ['receiverNationalCode', 'کد ملی گیرنده'],
    ['driverNationalCode', 'کد ملی راننده'],
    ['sourceAddress', 'آدرس مبدأ'], ['sourceCityName', 'شهر مبدأ'],
    ['sourceLatM', 'عرض مبدأ'], ['sourceLonM', 'طول مبدأ'],
    ['DestinationAddress', 'آدرس مقصد'], ['DestinationCityName', 'شهر مقصد'],
    ['destLatM', 'عرض مقصد'], ['destLonM', 'طول مقصد'],
    ['t1', 'پلاک t1'], ['t2', 'پلاک t2'], ['t3', 'پلاک t3'], ['t4', 'پلاک t4'],
    ['rent', 'کرایه'], ['value', 'ارزش بار'], ['loadList', 'لیست کالاها'],
  ];
  const missing = [];
  for (const [f, label] of required) {
    const v = b[f];
    if (v === undefined || v === null || v === '') missing.push(label);
  }
  if (Array.isArray(b.loadList) && b.loadList.length === 0) missing.push('لیست کالاها (حداقل یک کالا)');
  return { valid: missing.length === 0, missingRequired: missing };
}

const quotaInfo = (q) => ({
  otpRequestsToday: q.unfulfilled,
  otpDailyLimit: TIMINGS.DAILY_OTP_LIMIT,
  otpWrongCount: q.wrong,
  quotaResetAt: tehranDayInfo().resetAt.toISOString(),
});

// ═══════════════════════════════════════════════
// ثبت اولیه
// ═══════════════════════════════════════════════
export async function registerInitial(userData) {
  let registerPhase = 'idle';

  try {
    await connectRedis();
    const { nationalCode, password, barnameData } = userData || {};

    if (!nationalCode || !password || !barnameData) {
      return botError('validation', 'اطلاعات ورودی ناقص است.');
    }
    const v = validateBarnameData(barnameData);
    if (!v.valid) {
      return botError('validation', 'فیلدهای ضروری وجود ندارند:', { missingFields: v.missingRequired });
    }

    const quota = await getQuota(nationalCode);

    // ───────── ۱) مسدودی فعال ─────────
    if (quota.blockedUntil && new Date(quota.blockedUntil) > new Date()) {
      const hours = Math.ceil((new Date(quota.blockedUntil) - Date.now()) / 3600000);
      return botError('blocked', `حساب حدود ${hours} ساعت مسدود است.`, {
        blockedUntil: quota.blockedUntil,
        blockReason: quota.blockReason,
        remainingBlockHours: hours,
        ...quotaInfo(quota),
      });
    }

    const record = await getUserRecord(nationalCode);

    // ───────── ۲) قفل کوتاه بعد از ثبت موفق ─────────
    if (record?.isPostSuccessLocked && record.postSuccessLockUntil) {
      const mins = remainingMinutesUntil(new Date(record.postSuccessLockUntil).toISOString());
      if (mins > 0) {
        return botError('locked', `ثبت قبلی انجام شده؛ ${mins} دقیقه تا درخواست بعدی.`, {
          remainingLockMinutes: mins,
          lockedUntil: new Date(record.postSuccessLockUntil).toISOString(),
          ...quotaInfo(quota),
        });
      }
      await deleteUserRecord(nationalCode);
    }

    // ───────── ۳) کد OTP هنوز معتبر است ─────────
    if (record?.status === 'pending_otp') {
      const validity = record.otpValidityMinutes || TIMINGS.OTP_VALIDITY_MINUTES;

      if (!isOtpExpired(record.otpSentAt, validity)) {
        const remainingOtpMinutes = Math.max(1, Math.ceil(
          (record.otpSentAt + validity * 60000 - Date.now()) / 60000
        ));
        return botError('pending_otp',
          `کد پیامکی ارسال‌شده هنوز ${remainingOtpMinutes} دقیقه معتبر است. همان کد را وارد کنید.`,
          { remainingOtpMinutes, documentId: record.documentId, ...quotaInfo(quota) });
      }

      // کد وارد نشد → یک سهمیه سوخت
      const unfulfilled = quota.unfulfilled + 1;
      await patchQuota(nationalCode, { unfulfilled });
      await deleteUserRecord(nationalCode);
      log('Quota', `کد وارد نشد — سهمیه ${unfulfilled}/${TIMINGS.DAILY_OTP_LIMIT}`, null, 'warning');
    }

    // ───────── ۴) سقف ۳ درخواست بی‌پاسخ در روز ─────────
    const freshQuota = await getQuota(nationalCode);
    if (freshQuota.unfulfilled >= TIMINGS.DAILY_OTP_LIMIT) {
      const { resetAt, secondsToReset } = tehranDayInfo();
      // جلوی درخواست چهارم را می‌گیریم تا سامانه حساب را ۱۰ ساعت مسدود نکند
      await patchQuota(nationalCode, {
        blockedUntil: resetAt.toISOString(),
        blockReason: 'daily_otp_limit',
      });
      return botError('daily_otp_limit',
        `امروز ${freshQuota.unfulfilled} بار کد گرفتید و وارد نکردید. درخواست بعدی حساب را ${TIMINGS.BLOCK_HOURS} ساعت مسدود می‌کند؛ تا فردا صبر کنید.`,
        {
          blockedUntil: resetAt.toISOString(),
          blockReason: 'daily_otp_limit',
          remainingBlockHours: Math.ceil(secondsToReset / 3600),
          ...quotaInfo(freshQuota),
        });
    }

    // ───────── ۵) صفحه لاگین (۳ تلاش) ─────────
    const client = createHttpClient(false);

    const loginPageTry = await withRetry(() => httpGet(client, URLS.LOGIN_PAGE), {
      attempts: TIMINGS.MAX_RETRIES, base: TIMINGS.RETRY_BASE_MS, cap: TIMINGS.RETRY_CAP_MS,
      label: 'LoginPage', shouldRetry: shouldRetryAny,
    });

    const loginPage = loginPageTry.value;
    if (!loginPage || loginPage.status !== 200) {
      return botError('login_page',
        `دریافت صفحه لاگین ناموفق بود (Status: ${loginPage?.status ?? 'network'}).`,
        { attempts: loginPageTry.attempts, ...quotaInfo(freshQuota) });
    }

    const loginHtml = loginPage.data;
    const loginCsrf = extractFromHtml(loginHtml, 'RequestVerificationToken');
    const loginCapText = extractFromHtml(loginHtml, 'DNTCaptchaText');
    const loginCapToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
    const loginCapImg = extractCaptchaImageUrl(loginHtml);

    if (!loginCsrf || !loginCapText || !loginCapToken || !loginCapImg) {
      return botError('login_page', 'استخراج توکن‌های صفحه لاگین ناموفق بود.', { ...quotaInfo(freshQuota) });
    }

    const solvedLogin = await solveCaptcha(loginCapImg, 'login');
    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

    // ───────── ۶) POST لاگین (۳ تلاش) ─────────
    const loginPayload = new URLSearchParams({
      NationalCode: nationalCode,
      Password: password,
      DNTCaptchaText: loginCapText,
      DNTCaptchaInputText: solvedLogin,
      DNTCaptchaToken: loginCapToken,
      RequestVerificationToken: loginCsrf,
      CapType: String(CAPTCHA_TYPE),
    });

    const loginTry = await withRetry(
      () => httpPost(client, URLS.LOGIN_API, loginPayload.toString(), {
        RequestVerificationToken: loginCsrf, Referer: URLS.LOGIN_PAGE,
      }),
      { attempts: TIMINGS.MAX_RETRIES, label: 'LoginPost', shouldRetry: shouldRetryAny }
    );

    const loginRes = loginTry.value;
    if (!loginRes || loginRes.status !== 200) {
      return botError('login', `لاگین ناموفق بود (Status: ${loginRes?.status ?? 'network'}).`,
        { attempts: loginTry.attempts, ...quotaInfo(freshQuota) });
    }

    const loginData = loginRes.data;
    if (typeof loginData === 'object' && loginData !== null && loginData.success !== true) {
      return botError('login', loginData.message || 'کد ملی یا رمز عبور اشتباه است.',
        { retryable: false, ...quotaInfo(freshQuota) });
    }
    if (typeof loginData === 'string' && loginData.includes('ورود به سامانه')) {
      return botError('login', 'کد ملی، رمز عبور یا کپچا اشتباه است.',
        { retryable: false, ...quotaInfo(freshQuota) });
    }

    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

    // ───────── ۷) صفحه فرم (۳ تلاش) ─────────
    const formTry = await withRetry(() => httpGet(client, URLS.FORM_PAGE), {
      attempts: TIMINGS.MAX_RETRIES, label: 'FormPage', shouldRetry: shouldRetryAny,
    });

    const formPage = formTry.value;
    if (!formPage || formPage.status !== 200) {
      return botError('form_page', `دریافت صفحه فرم ناموفق بود (Status: ${formPage?.status ?? 'network'}).`,
        { attempts: formTry.attempts, ...quotaInfo(freshQuota) });
    }

    const formHtml = formPage.data;
    const formCsrf = extractFromHtml(formHtml, 'RequestVerificationToken');
    const formCapText = extractFromHtml(formHtml, 'DNTCaptchaText');
    const formCapToken = extractFromHtml(formHtml, 'DNTCaptchaToken');
    const formCapImg = extractCaptchaImageUrl(formHtml);

    if (!formCsrf || !formCapText || !formCapToken || !formCapImg) {
      return botError('form_page', 'استخراج توکن‌های صفحه فرم ناموفق بود.', { ...quotaInfo(freshQuota) });
    }

    const solvedForm = await solveCaptcha(formCapImg, 'form');
    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

    // ───────── ۸) Payload ─────────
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
      t1: String(barnameData.t1 || ''), t2: String(barnameData.t2 || ''),
      t3: String(barnameData.t3 || ''), t4: String(barnameData.t4 || ''),
      value: String(barnameData.value || '0'),
      SendSMS: barnameData.SendSMS !== false ? 'true' : 'false',
      loadList: typeof barnameData.loadList === 'string'
        ? barnameData.loadList : JSON.stringify(barnameData.loadList || []),
      DNTCaptchaText: formCapText,
      DNTCaptchaInputText: solvedForm,
      DNTCaptchaToken: formCapToken,
      capToken: '',
      SelfDeclaredTimeOfStartShipment: getPersianDateTime(10),
      IsCompanySender: String(barnameData.IsCompanySender ?? false),
      IsCompanyReceiver: String(barnameData.IsCompanyReceiver ?? false),
    });

    // ───────── ۹) POST ثبت (۳ تلاش — سایت برای این قفل نمی‌کند) ─────────
    registerPhase = 'sent';
    const regTry = await withRetry(
      () => httpPost(client, URLS.REGISTER_API, registerPayload.toString(), {
        RequestVerificationToken: formCsrf, Referer: URLS.FORM_PAGE,
      }),
      { attempts: TIMINGS.MAX_RETRIES, label: 'RegisterPost', shouldRetry: shouldRetryAny }
    );
    registerPhase = 'answered';

    const regRes = regTry.value;
    if (!regRes || regRes.status !== 200) {
      return botError('register',
        `ثبت بارنامه ناموفق بود (Status: ${regRes?.status ?? 'network'}). می‌توانید دوباره تلاش کنید.`,
        { attempts: regTry.attempts, ambiguous: !regRes, ...quotaInfo(freshQuota) });
    }

    let parsed;
    try {
      parsed = typeof regRes.data === 'string' ? JSON.parse(regRes.data) : regRes.data;
    } catch {
      return botError('register', 'پاسخ سرور قابل تحلیل نیست.', { ...quotaInfo(freshQuota) });
    }

    const inner = parsed?.data;
    const siteBlocked = /مسدود/.test(`${parsed?.message || ''} ${inner?.resultMessage || ''}`);

    if (!parsed?.success || !inner || inner.resultCode !== 200) {
      const message = inner?.resultMessage || parsed?.message || 'ثبت بارنامه ناموفق بود.';
      if (siteBlocked) {
        const until = hoursFromNow(TIMINGS.BLOCK_HOURS).toISOString();
        await patchQuota(nationalCode, { blockedUntil: until, blockReason: 'site_blocked' });
        return botError('blocked', message, {
          blockedUntil: until, blockReason: 'site_blocked',
          remainingBlockHours: TIMINGS.BLOCK_HOURS, ...quotaInfo(freshQuota),
        });
      }
      return botError('register', message, { retryable: false, ...quotaInfo(freshQuota) });
    }

    const documentId = inner.obj?.id;
    if (!documentId) {
      return botError('register', 'شناسه سند از سرور دریافت نشد.',
        { ambiguous: true, ...quotaInfo(freshQuota) });
    }

    // ───────── ۱۰) ذخیره session ─────────
    const sessionCookies = await extractCookies(client, BASE_URL);
    await saveUserRecord(nationalCode, {
      nationalCode,
      mobile: barnameData.senderMobile || barnameData.receiverMobile || '',
      documentId: String(documentId),
      sessionCookies,
      formCsrfToken: formCsrf,
      capType: String(CAPTCHA_TYPE),
      otpSentAt: Date.now(),
      otpValidityMinutes: TIMINGS.OTP_VALIDITY_MINUTES,
      createdAt: Date.now(),
      status: 'pending_otp',
      isPostSuccessLocked: false,
      postSuccessLockUntil: '',
    });

    log('registerInitial', 'ثبت اولیه موفق', { documentId }, 'success');

    return {
      success: true,
      message: 'ثبت اولیه موفق بود. پیامک ارسال شد.',
      data: {
        documentId: String(documentId),
        isOtpNeeded: inner.obj?.isOtpNeeded,
        otpValidityMinutes: TIMINGS.OTP_VALIDITY_MINUTES,
        ...quotaInfo(freshQuota),
      },
    };

  } catch (error) {
    log('registerInitial', 'خطای غیرمنتظره', error.message, 'error');
    return botError('unexpected', `خطای غیرمنتظره: ${error.message}`, {
      ambiguous: registerPhase === 'sent',
      details: { code: error.code || null },
    });
  }
}

// ═══════════════════════════════════════════════
// تأیید OTP — قوانین ۵ دقیقه / ۱ خطای بخشیده / ۱۰ ساعت
// ═══════════════════════════════════════════════
export async function verifyOtp(otpData) {
  try {
    await connectRedis();
    const { nationalCode, code } = otpData || {};
    if (!nationalCode || !code) return botError('validation', 'nationalCode و code الزامی هستند.');

    const quota = await getQuota(nationalCode);

    if (quota.blockedUntil && new Date(quota.blockedUntil) > new Date()) {
      const hours = Math.ceil((new Date(quota.blockedUntil) - Date.now()) / 3600000);
      return botError('blocked', `حساب حدود ${hours} ساعت مسدود است.`, {
        blockedUntil: quota.blockedUntil, blockReason: quota.blockReason,
        remainingBlockHours: hours, ...quotaInfo(quota),
      });
    }

    const record = await getUserRecord(nationalCode);
    if (!record) return botError('not_found', 'رکوردی یافت نشد. ابتدا درخواست ثبت ارسال کنید.');

    const validity = record.otpValidityMinutes || TIMINGS.OTP_VALIDITY_MINUTES;

    // ───────── مهلت ۵ دقیقه ─────────
    if (isOtpExpired(record.otpSentAt, validity)) {
      const unfulfilled = quota.unfulfilled + 1;
      await patchQuota(nationalCode, { unfulfilled });
      await deleteUserRecord(nationalCode);

      if (unfulfilled >= TIMINGS.DAILY_OTP_LIMIT) {
        const { resetAt } = tehranDayInfo();
        await patchQuota(nationalCode, {
          blockedUntil: resetAt.toISOString(), blockReason: 'daily_otp_limit',
        });
        return botError('daily_otp_limit',
          `کد منقضی شد و امروز ${unfulfilled} بار کد بی‌پاسخ داشتید. تا فردا امکان درخواست نیست.`,
          { blockedUntil: resetAt.toISOString(), blockReason: 'daily_otp_limit', ...quotaInfo(quota) });
      }

      return botError('otp_expired',
        `مهلت ۵ دقیقه‌ای کد تمام شد. می‌توانید دوباره درخواست دهید (${unfulfilled}/${TIMINGS.DAILY_OTP_LIMIT}).`,
        { otpRequestsToday: unfulfilled, otpDailyLimit: TIMINGS.DAILY_OTP_LIMIT });
    }

    // ───────── ارسال کد ─────────
    const client = createHttpClient(true);
    if (record.sessionCookies) {
      for (const cookie of String(record.sessionCookies).split('; ')) {
        try { await client.defaults.jar.setCookie(cookie, BASE_URL); }
        catch (e) { log('verifyOtp', 'خطای کوکی', e.message, 'warning'); }
      }
    }

    const otpRes = await httpPost(client, URLS.OTP_API,
      new URLSearchParams({ docId: record.documentId, code }).toString(),
      { RequestVerificationToken: record.formCsrfToken, Referer: URLS.FORM_PAGE });

    if (otpRes.status !== 200) {
      return botError('otp_expired', `خطا در ارسال کد (Status: ${otpRes.status}).`,
        { retryable: true, serverResponse: safeBody(otpRes.data) });
    }

    let parsed;
    try { parsed = typeof otpRes.data === 'string' ? JSON.parse(otpRes.data) : otpRes.data; }
    catch { return botError('otp_expired', 'پاسخ سرور قابل تحلیل نیست.', { retryable: true }); }

    // ───────── کد اشتباه ─────────
    if (!parsed?.success || parsed?.data?.resultCode !== 200) {
      const wrong = quota.wrong + 1;
      await patchQuota(nationalCode, { wrong });

      if (wrong > TIMINGS.OTP_WRONG_TOLERANCE) {
        const until = hoursFromNow(TIMINGS.BLOCK_HOURS).toISOString();
        await patchQuota(nationalCode, { blockedUntil: until, blockReason: 'otp_wrong_twice' });
        await deleteUserRecord(nationalCode);
        return botError('otp_wrong_blocked',
          `کد برای بار دوم اشتباه وارد شد. حساب ${TIMINGS.BLOCK_HOURS} ساعت مسدود شد.`,
          { blockedUntil: until, blockReason: 'otp_wrong_twice',
            remainingBlockHours: TIMINGS.BLOCK_HOURS, otpWrongCount: wrong });
      }

      const remainingOtpMinutes = Math.max(1, Math.ceil(
        (record.otpSentAt + validity * 60000 - Date.now()) / 60000
      ));
      return botError('otp_wrong',
        `کد اشتباه بود. یک بار بخشیده شد؛ ${remainingOtpMinutes} دقیقه فرصت دارید کد درست را وارد کنید. دفعه بعد اشتباه = ${TIMINGS.BLOCK_HOURS} ساعت مسدودی.`,
        {
          otpWrongCount: wrong, remainingOtpMinutes,
          documentId: record.documentId, canRetryCode: true,
          warning: 'در تلاش بعدی حتماً کد درست را وارد کنید.',
        });
    }

    // ───────── موفق: کد رهگیری ─────────
    let trackingCode = '';
    try {
      const tr = await httpPost(client, URLS.TRACKING_API,
        new URLSearchParams({ id: record.documentId }).toString(),
        { RequestVerificationToken: record.formCsrfToken, Referer: URLS.FORM_PAGE });
      if (tr.status === 200) {
        const raw = tr.data;
        if (typeof raw === 'string') {
          trackingCode = raw.trim().replace(/^"|"$/g, '');
          if (trackingCode.startsWith('{') || trackingCode.startsWith('[')) {
            try {
              const o = JSON.parse(trackingCode);
              trackingCode = String(o?.trackingCode ?? o?.data?.obj ?? o?.data ?? '');
            } catch { /* رشته */ }
          }
        } else if (raw && typeof raw === 'object') {
          trackingCode = String(raw.trackingCode ?? raw.data?.obj ?? raw.data ?? '');
        }
        if (trackingCode === '[object Object]') trackingCode = '';
      }
    } catch (e) { log('verifyOtp', 'کد رهگیری دریافت نشد', e.message, 'warning'); }

    await resetQuotaCounters(nationalCode);

    const lockMs = TIMINGS.POST_SUCCESS_LOCK_MINUTES * 60000;
    await updateUserRecord(nationalCode, {
      status: 'completed',
      trackingCode,
      isPostSuccessLocked: lockMs > 0,
      postSuccessLockUntil: lockMs > 0 ? Date.now() + lockMs : '',
    });

    return {
      success: true,
      message: trackingCode ? 'بارنامه ثبت نهایی شد.' : 'بارنامه ثبت شد؛ کد رهگیری بعداً خوانده شود.',
      data: {
        documentId: record.documentId, trackingCode,
        trackingPending: !trackingCode,
        postSuccessLockMinutes: TIMINGS.POST_SUCCESS_LOCK_MINUTES,
      },
    };

  } catch (error) {
    log('verifyOtp', 'خطای غیرمنتظره', error.message, 'error');
    return botError('unexpected', `خطای غیرمنتظره: ${error.message}`);
  }
}

export { cleanupExpiredRecords } from './redis-manager.js';