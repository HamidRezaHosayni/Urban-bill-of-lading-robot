/**
 * اسکریپت استخراج لیست محصولات از سامانه barname.utcms.ir
 * 
 * نحوه استفاده:
 *   cd backend
 *   node scripts/fetch-products.js
 * 
 * متغیرهای محیطی مورد نیاز (در فایل .env یا .env.local):
 *   SAMANEH_NATIONAL_CODE - کد ملی سامانه
 *   SAMANEH_PASSWORD      - رمز عبور سامانه
 * 
 * خروجی: backend/data/products.json
 */

import "dotenv/config"
import { createHttpClient, httpGet, httpPost } from '../modules/barname-bot/http-client.js';
import { solveCaptcha } from '../modules/barname-bot/captcha-handler.js';
import { URLS, TIMINGS, CAPTCHA_TYPE } from '../modules/barname-bot/constants.js';
import {
  extractFromHtml,
  extractCaptchaImageUrl,
  log,
  withRetry,
  humanDelay,
} from '../modules/barname-bot/utils.js';
import { writeFileSync, existsSync, readFileSync, mkdirSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// ═══════════════════════════════════════════════
// تنظیمات
// ═══════════════════════════════════════════════

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const DATA_DIR = join(__dirname, '../data');
const OUTPUT_FILE = join(DATA_DIR, 'products.json');

// فقط حروف الفبای فارسی (۳۲ حرف اصلی + ۴ حرف پرکاربرد)
const PERSIAN_PREFIXES = [
  'ا', 'آ', 'ب', 'پ', 'ت', 'ث', 'ج', 'چ', 'ح', 'خ',
  'د', 'ذ', 'ر', 'ز', 'ژ', 'س', 'ش', 'ص', 'ض', 'ط',
  'ظ', 'ع', 'غ', 'ف', 'ق', 'ک', 'گ', 'ل', 'م', 'ن',
  'و', 'ه', 'ی',
  // حروف پرکاربرد اضافی
  'ء', 'ة', 'ئ', 'ؤ',
];

// تاخیر بین درخواست‌ها (میلی‌ثانیه)
const REQUEST_DELAY_MS = 800;

// حداکثر تلاش برای لاگین
const MAX_LOGIN_ATTEMPTS = 5;

// ═══════════════════════════════════════════════
// توابع کمکی
// ═══════════════════════════════════════════════

const isInfraStatus = (s) =>
  s === 503 || s === 408 || s === 502 || s === 504;
const isNetError = (e) =>
  ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'ENOTFOUND', 'ERR_BAD_RESPONSE'].includes(e?.code);
const shouldRetryAny = (r) =>
  isInfraStatus(r?.status) || isNetError(r) || r?.name === 'Error';

// ═══════════════════════════════════════════════
// لاگین به سامانه با retry کامل
// ═══════════════════════════════════════════════

async function loginToSamaneh(client) {
  const nationalCode = process.env.SAMANEH_NATIONAL_CODE;
  const password = process.env.SAMANEH_PASSWORD;

  if (!nationalCode || !password) {
    throw new Error(
      'متغیرهای SAMANEH_NATIONAL_CODE و SAMANEH_PASSWORD در .env تنظیم نشده‌اند'
    );
  }

  log('FetchProducts', 'شروع لاگین به سامانه...', null, 'info');

  for (let attempt = 1; attempt <= MAX_LOGIN_ATTEMPTS; attempt++) {
    log('FetchProducts', `تلاش لاگین ${attempt}/${MAX_LOGIN_ATTEMPTS}`, null, 'info');

    try {
      // ۱) دریافت صفحه لاگین
      const loginPageTry = await withRetry(
        () => httpGet(client, URLS.LOGIN_PAGE),
        {
          attempts: 3,
          base: TIMINGS.RETRY_BASE_MS,
          cap: TIMINGS.RETRY_CAP_MS,
          label: 'LoginPage',
          shouldRetry: shouldRetryAny,
        }
      );

      const loginPage = loginPageTry.value;
      if (!loginPage || loginPage.status !== 200) {
        throw new Error(
          `دریافت صفحه لاگین ناموفق بود (Status: ${loginPage?.status ?? 'network'})`
        );
      }

      const loginHtml = loginPage.data;
      const loginCsrf = extractFromHtml(loginHtml, 'RequestVerificationToken');
      const loginCapText = extractFromHtml(loginHtml, 'DNTCaptchaText');
      const loginCapToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
      const loginCapImg = extractCaptchaImageUrl(loginHtml);

      if (!loginCsrf || !loginCapText || !loginCapToken || !loginCapImg) {
        throw new Error('استخراج توکن‌های صفحه لاگین ناموفق بود');
      }

      // ۲) حل کپچا با retry
      let solvedLogin;
      let captchaAttempts = 0;
      const MAX_CAPTCHA_ATTEMPTS = 3;

      while (captchaAttempts < MAX_CAPTCHA_ATTEMPTS) {
        captchaAttempts++;
        log('FetchProducts', `تلاش حل کپچا ${captchaAttempts}/${MAX_CAPTCHA_ATTEMPTS}`, null, 'info');

        try {
          solvedLogin = await solveCaptcha(loginCapImg, 'login');
          if (solvedLogin && solvedLogin.length > 0) {
            log('FetchProducts', `کپچا حل شد: "${solvedLogin}"`, null, 'success');
            break;
          }
        } catch (captchaError) {
          log('FetchProducts', `خطا در حل کپچا: ${captchaError.message}`, null, 'warning');
          
          // اگر INVALID_EXPRESSION بود، صفحه لاگین را دوباره بگیر
          if (captchaError.message?.includes('INVALID_EXPRESSION')) {
            log('FetchProducts', 'کپچا نامعتبر - دریافت صفحه جدید...', null, 'warning');
            
            // تاخیر بیشتر
            await new Promise((resolve) => setTimeout(resolve, 3000));
            
            // دریافت صفحه لاگین جدید
            const newLoginPage = await httpGet(client, URLS.LOGIN_PAGE);
            if (newLoginPage.status === 200) {
              const newHtml = newLoginPage.data;
              const newCapImg = extractCaptchaImageUrl(newHtml);
              if (newCapImg) {
                loginCapImg = newCapImg; // آپدیت کپچا
              }
            }
          }
        }

        if (captchaAttempts < MAX_CAPTCHA_ATTEMPTS) {
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }

      if (!solvedLogin) {
        throw new Error('حل کپچا بعد از چند تلاش ناموفق بود');
      }

      await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

      // ۳) ارسال درخواست لاگین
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
        () =>
          httpPost(client, URLS.LOGIN_API, loginPayload.toString(), {
            RequestVerificationToken: loginCsrf,
            Referer: URLS.LOGIN_PAGE,
          }),
        {
          attempts: 1,
          label: 'LoginPost',
          shouldRetry: shouldRetryAny,
        }
      );

      const loginRes = loginTry.value;
      
      // اگر 503 گرفت، دوباره تلاش کن
      if (!loginRes || loginRes.status === 503) {
        log('FetchProducts', `سرور 503 داد - انتظار 5 ثانیه و تلاش مجدد...`, null, 'warning');
        await new Promise((resolve) => setTimeout(resolve, 5000));
        continue; // برو به تلاش بعدی
      }

      if (loginRes.status !== 200) {
        throw new Error(
          `لاگین ناموفق بود (Status: ${loginRes?.status ?? 'network'})`
        );
      }

      const loginData = loginRes.data;
      
      // بررسی خطای کپچا
      if (typeof loginData === 'string' && loginData.includes('کد امنیتی')) {
        log('FetchProducts', 'کپچا اشتباه بود - تلاش مجدد...', null, 'warning');
        await new Promise((resolve) => setTimeout(resolve, 3000));
        continue;
      }

      if (typeof loginData === 'object' && loginData !== null && loginData.success !== true) {
        throw new Error(loginData.message || 'کد ملی یا رمز عبور اشتباه است');
      }
      
      if (typeof loginData === 'string' && loginData.includes('ورود به سامانه')) {
        throw new Error('کد ملی، رمز عبور یا کپچا اشتباه است');
      }

      log('FetchProducts', '✓ لاگین موفق', null, 'success');

      // ۴) رفتن به صفحه فرم برای گرفتن CSRF token
      await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

      const formPageTry = await withRetry(
        () => httpGet(client, URLS.FORM_PAGE),
        {
          attempts: 3,
          label: 'FormPage',
          shouldRetry: shouldRetryAny,
        }
      );

      const formPage = formPageTry.value;
      if (!formPage || formPage.status !== 200) {
        throw new Error(
          `دریافت صفحه فرم ناموفق بود (Status: ${formPage?.status ?? 'network'})`
        );
      }

      const formCsrf = extractFromHtml(formPage.data, 'RequestVerificationToken');
      if (!formCsrf) {
        throw new Error('استخراج CSRF token از صفحه فرم ناموفق بود');
      }

      log('FetchProducts', `✓ CSRF token دریافت شد`, null, 'success');
      return formCsrf;

    } catch (error) {
      log('FetchProducts', `خطا در تلاش ${attempt}: ${error.message}`, null, 'error');
      
      if (attempt < MAX_LOGIN_ATTEMPTS) {
        const waitTime = 5000 * attempt; // افزایش تاخیر
        log('FetchProducts', `انتظار ${waitTime / 1000} ثانیه قبل از تلاش بعدی...`, null, 'info');
        await new Promise((resolve) => setTimeout(resolve, waitTime));
      } else {
        throw error;
      }
    }
  }

  throw new Error(`لاگین بعد از ${MAX_LOGIN_ATTEMPTS} تلاش ناموفق بود`);
}

// ═══════════════════════════════════════════════
// جستجوی محصولات با یک پیشوند
// ═══════════════════════════════════════════════

async function searchProducts(client, csrf, prefix) {
  try {
    const url = `https://barname.utcms.ir/Barname/Document/KalaSearch?txtkala=${encodeURIComponent(prefix)}`;

    const res = await httpGet(client, url, {
      RequestVerificationToken: csrf,
      Referer: URLS.FORM_PAGE,
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json, text/javascript, */*; q=0.01',
    });

    if (!res || res.status !== 200) {
      log('FetchProducts', `خطا در جستجوی "${prefix}" (Status: ${res?.status})`, null, 'warning');
      return [];
    }

    const data = res.data;
    let parsed;
    try {
      parsed = typeof data === 'string' ? JSON.parse(data) : data;
    } catch {
      return [];
    }

    if (!Array.isArray(parsed)) {
      return [];
    }

    // استخراج فقط فیلدهای مورد نیاز (id و name)
    return parsed
      .map((item) => ({
        id: Number(item.id),
        name: String(item.label || item.value || '').trim(),
      }))
      .filter((item) => item.id && item.name);
  } catch (error) {
    log('FetchProducts', `خطا در جستجوی "${prefix}": ${error.message}`, null, 'error');
    return [];
  }
}

// ═══════════════════════════════════════════════
// بارگذاری محصولات موجود (برای ادامه از نقطه قطع‌شده)
// ═══════════════════════════════════════════════

function loadExistingProducts() {
  if (!existsSync(OUTPUT_FILE)) {
    return [];
  }
  try {
    const content = readFileSync(OUTPUT_FILE, 'utf-8');
    const parsed = JSON.parse(content);
    if (Array.isArray(parsed)) {
      log('FetchProducts', `${parsed.length} محصول موجود بارگذاری شد (برای ادغام)`, null, 'info');
      return parsed;
    }
  } catch {
    // فایل خراب است، از صفر شروع می‌کنیم
  }
  return [];
}

// ═══════════════════════════════════════════════
// ذخیره محصولات در فایل JSON
// ═══════════════════════════════════════════════

function saveProducts(products) {
  // اطمینان از وجود پوشه data
  if (!existsSync(DATA_DIR)) {
    mkdirSync(DATA_DIR, { recursive: true });
  }

  // مرتب‌سازی بر اساس نام (فارسی)
  const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name, 'fa'));

  writeFileSync(OUTPUT_FILE, JSON.stringify(sorted, null, 2), 'utf-8');
  return sorted;
}

// ═══════════════════════════════════════════════
// تابع اصلی
// ═══════════════════════════════════════════════

async function main() {
  console.log('\n🚀 شروع استخراج محصولات از سامانه barname.utcms.ir\n');

  // بارگذاری محصولات موجود
  const existingProducts = loadExistingProducts();
  const allProducts = new Map();

  // اضافه کردن محصولات موجود به Map (برای deduplication)
  for (const product of existingProducts) {
    if (product.id && product.name) {
      allProducts.set(product.id, product);
    }
  }

  // ساخت کلاینت HTTP
  const client = createHttpClient(false);

  // لاگین با retry
  let csrf;
  try {
    csrf = await loginToSamaneh(client);
  } catch (error) {
    console.error(`\n❌ خطا در لاگین: ${error.message}`);
    console.error('\n💡 راهنما:');
    console.error('   ۱. مطمئن شوید فایل .env.local در ریشه پروژه وجود دارد');
    console.error('   ۲. متغیرهای SAMANEH_NATIONAL_CODE و SAMANEH_PASSWORD تنظیم شده‌اند');
    console.error('   ۳. کد ملی و رمز عبور صحیح هستند');
    console.error('   ۴. سامانه barname.utcms.ir در دسترس است (گاهی 503 می‌دهد)');
    console.error('   ۵. سرویس حل کپچا فعال است\n');
    process.exit(1);
  }

  // جستجو با هر پیشوند
  log('FetchProducts', `شروع جستجو با ${PERSIAN_PREFIXES.length} حرف فارسی...`, null, 'info');
  console.log('');

  const startTime = Date.now();

  for (let i = 0; i < PERSIAN_PREFIXES.length; i++) {
    const prefix = PERSIAN_PREFIXES[i];
    const products = await searchProducts(client, csrf, prefix);

    let newCount = 0;
    for (const product of products) {
      if (!allProducts.has(product.id)) {
        allProducts.set(product.id, product);
        newCount++;
      }
    }

    const progress = i + 1;
    const total = PERSIAN_PREFIXES.length;
    const percent = Math.round((progress / total) * 100);
    const bar = '█'.repeat(Math.floor(percent / 5)) + '░'.repeat(20 - Math.floor(percent / 5));

    console.log(
      `[${bar}] ${progress}/${total} (${percent}%) | "${prefix}" → ${products.length} محصول (${newCount} جدید) | مجموع: ${allProducts.size}`
    );

    // تاخیر بین درخواست‌ها
    if (i < PERSIAN_PREFIXES.length - 1) {
      await new Promise((resolve) => setTimeout(resolve, REQUEST_DELAY_MS));
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  // ذخیره نتایج
  const finalProducts = saveProducts(Array.from(allProducts.values()));

  // نمایش آمار نهایی
  console.log('\n' + '═'.repeat(60));
  console.log('✅ استخراج محصولات با موفقیت انجام شد');
  console.log('═'.repeat(60));
  console.log(`📦 کل محصولات:          ${finalProducts.length}`);
  console.log(`📁 فایل خروجی:          ${OUTPUT_FILE}`);
  console.log(`💾 حجم فایل:            ${(JSON.stringify(finalProducts).length / 1024).toFixed(1)} KB`);
  console.log(`⏱️  زمان اجرا:           ${elapsed} ثانیه`);
  console.log(`🔤 تعداد حروف جستجو:    ${PERSIAN_PREFIXES.length}`);
  console.log('═'.repeat(60));
  console.log('');
  console.log('💡 نکته: برای به‌روزرسانی لیست، همین اسکریپت را دوباره اجرا کنید.');
  console.log('   محصولات جدید به لیست موجود اضافه می‌شوند (بدون تکراری).\n');
}

// ═══════════════════════════════════════════════
// اجرای اسکریپت
// ═══════════════════════════════════════════════

main().catch((error) => {
  console.error('\n❌ خطای غیرمنتظره:', error.message);
  console.error(error.stack);
  process.exit(1);
});