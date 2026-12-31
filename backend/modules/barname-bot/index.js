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

import { readFileSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';


const isInfraStatus = (s) => s === 503 || s === 408 || s === 502 || s === 504;
const isNetError = (e) => ['ECONNRESET', 'ETIMEDOUT', 'ECONNABORTED', 'EAI_AGAIN', 'ENOTFOUND', 'ERR_BAD_RESPONSE'].includes(e?.code);
const shouldRetryAny = (r) => isInfraStatus(r?.status) || isNetError(r) || r?.name === 'Error';

// سامانه شهر را جداگانه از آدرس دریافت می‌کند. اگر آدرس هم با شهر شروع شود،
// سامانه آن را دوباره کنار نام شهر نمایش می‌دهد؛ بنابراین فقط پیشوندهای تکراری
// شهر را از آدرس حذف می‌کنیم و بخش محله/منطقه/خیابان را نگه می‌داریم.
const LOCATION_SEPARATOR = /[,،؛;|/–—-]+/;
const REVERSE_GEOCODER_URL = process.env.REVERSE_GEOCODER_URL || 'https://nominatim.openstreetmap.org/reverse';
const REVERSE_GEOCODE_TIMEOUT_MS = 8000;
const REVERSE_GEOCODE_CACHE_TTL_MS = 10 * 60 * 1000;
const REVERSE_GEOCODE_MIN_INTERVAL_MS = 1000;
const reverseGeocodeCache = new Map();
let reverseGeocodeQueue = Promise.resolve();
let lastReverseGeocodeAt = 0;

const escapeLocationRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const normalizeLocationText = (value) => String(value ?? '')
  .replace(/[يى]/g, 'ی')
  .replace(/ك/g, 'ک')
  .replace(/\s+/g, ' ')
  .trim();

const normalizeLocationCity = (value) => {
  const raw = normalizeLocationText(value);
  if (!raw) return '';

  const parts = raw.split(LOCATION_SEPARATOR).map((part) => part.trim()).filter(Boolean);
  const repeatedCity = parts.length > 1 && parts.every((part) => part === parts[0])
    ? parts[0]
    : raw;

  return repeatedCity.replace(/^(?:استان|شهرستان|شهر)\s+/u, '').trim();
};

const locationCompareKey = (value) => normalizeLocationText(value)
  .replace(/^(?:استان|شهرستان|شهر)\s+/u, '')
  .toLowerCase();

const stripRepeatedCityPrefix = (address, cityName) => {
  let clean = normalizeLocationText(address);
  const city = normalizeLocationCity(cityName);
  if (!clean || !city) return clean;

  const cityPattern = escapeLocationRegex(city);
  const prefixPattern = new RegExp(
    `^(?:(?:استان|شهرستان|شهر)\\s+)?${cityPattern}\\s*(?:[,،؛;|/–—-]\\s*|$)`,
    'iu'
  );

  // چند بار تکرار پشت سر هم را حذف می‌کند؛ برای مثال:
  // «قم، قم-قم-ولیعصر-...» → «ولیعصر-...»
  for (let i = 0; i < 20; i += 1) {
    const next = clean.replace(prefixPattern, '').trim();
    if (next === clean) break;
    clean = next;
  }

  return clean.replace(/^[,،؛;|/\-–—\s]+/, '').trim();
};

const formatLocationForRegister = (cityName, address) => ({
  cityName: normalizeLocationCity(cityName),
  address: stripRepeatedCityPrefix(address, cityName),
});

// سامانه در چاپ نهایی متن address را نمایش می‌دهد و نام شهر را از فیلد جداگانه
// کنار آن اضافه نمی‌کند؛ بنابراین شهر را دقیقاً یک‌بار به ابتدای آدرس اضافه می‌کنیم.
const formatAddressWithCity = ({ cityName, address }) => [cityName, address]
  .map(normalizeLocationText)
  .filter(Boolean)
  .join('، ');

const coordinateKey = (lat, lng) => {
  const latitude = Number(lat);
  const longitude = Number(lng);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return '';
  return `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
};

const rememberReverseGeocode = (key, value) => {
  if (reverseGeocodeCache.size >= 250) {
    const firstKey = reverseGeocodeCache.keys().next().value;
    reverseGeocodeCache.delete(firstKey);
  }
  reverseGeocodeCache.set(key, { ...value, expiresAt: Date.now() + REVERSE_GEOCODE_CACHE_TTL_MS });
};

const withReverseGeocodeRateLimit = (task) => {
  const run = reverseGeocodeQueue.then(async () => {
    const waitMs = REVERSE_GEOCODE_MIN_INTERVAL_MS - (Date.now() - lastReverseGeocodeAt);
    if (waitMs > 0) await delay(waitMs);
    lastReverseGeocodeAt = Date.now();
    return task();
  });

  reverseGeocodeQueue = run.catch(() => undefined);
  return run;
};

const reverseGeocodeLocation = async (cityName, lat, lng) => {
  const key = coordinateKey(lat, lng);
  if (!key) return null;

  const cached = reverseGeocodeCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached;
  if (cached) reverseGeocodeCache.delete(key);

  try {
    const result = await withReverseGeocodeRateLimit(async () => {
      const [latitude, longitude] = key.split(',');
      const url = new URL(REVERSE_GEOCODER_URL);
      url.searchParams.set('format', 'jsonv2');
      url.searchParams.set('lat', latitude);
      url.searchParams.set('lon', longitude);
      url.searchParams.set('zoom', '18');
      url.searchParams.set('addressdetails', '1');
      url.searchParams.set('accept-language', 'fa');

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), REVERSE_GEOCODE_TIMEOUT_MS);
      try {
        const response = await fetch(url, {
          headers: {
            Accept: 'application/json',
            // نام عمومی برنامه؛ اطلاعات کاربر یا پروژه به سرویس بیرونی ارسال نمی‌شود.
            'User-Agent': 'shipping-app-location-lookup/1.0',
          },
          signal: controller.signal,
        });
        if (!response.ok) return null;

        const payload = await response.json();
        const address = payload?.address || {};
        const resolvedCity = normalizeLocationCity(
          cityName || address.city || address.town || address.municipality || address.village
        );
        const parts = [
          address.neighbourhood,
          address.quarter,
          address.suburb,
          address.city_district,
          address.road,
          address.pedestrian,
          address.residential,
          address.industrial,
          address.hamlet,
          address.village,
        ]
          .map(normalizeLocationText)
          .filter(Boolean)
          .filter((part, index, all) => all.findIndex((item) => locationCompareKey(item) === locationCompareKey(part)) === index)
          .filter((part) => locationCompareKey(part) !== locationCompareKey(resolvedCity));

        const resolved = {
          cityName: resolvedCity,
          // txtAddressSource/txtAddressDest در فرم رسمی حداکثر ۲۵۰ کاراکتر هستند.
          address: parts.join('، ').slice(0, 250),
        };
        rememberReverseGeocode(key, resolved);
        return resolved;
      } finally {
        clearTimeout(timeout);
      }
    });

    return result;
  } catch (error) {
    log('ReverseGeocode', 'تبدیل مختصات به آدرس انجام نشد؛ از آدرس ذخیره‌شده استفاده می‌شود.', {
      reason: error?.name === 'AbortError' ? 'timeout' : error?.message,
    }, 'warning');
    return null;
  }
};

const resolveLocationForRegister = async (cityName, address, lat, lng) => {
  const formatted = formatLocationForRegister(cityName, address);
  if (formatted.address) return formatted;

  // وقتی فقط «شهر، استان» ذخیره شده، آدرس واقعی را از نقطه‌ای که مدیر روی نقشه
  // ثبت کرده می‌خوانیم. اگر سرویس در دسترس نباشد، validation عمداً خطا می‌دهد
  // تا آدرس ساختگی به سامانه رسمی ارسال نشود.
  const reverse = await reverseGeocodeLocation(formatted.cityName, lat, lng);
  if (!reverse?.address) return formatted;

  return {
    cityName: formatted.cityName || reverse.cityName,
    address: formatLocationForRegister(formatted.cityName || reverse.cityName, reverse.address).address,
  };
};

const resolveRegisterLocations = async (barnameData) => ({
  source: await resolveLocationForRegister(
    barnameData.sourceCityName,
    barnameData.sourceAddress,
    barnameData.sourceLatM,
    barnameData.sourceLonM
  ),
  destination: await resolveLocationForRegister(
    barnameData.DestinationCityName,
    barnameData.DestinationAddress,
    barnameData.destLatM,
    barnameData.destLonM
  ),
});

// ═══════════════════════════════════════════════
// توابع کمکی برای استخراج لیست کالاها
// ═══════════════════════════════════════════════

const __filename_bot = fileURLToPath(import.meta.url);
const __dirname_bot = dirname(__filename_bot);
const productsPath = join(__dirname_bot, '../../data/products.json');


const citiesPath = join(__dirname_bot, '../../data/cities.json');

let citiesCache = null;

const loadCitiesForLookup = () => {
  if (!citiesCache) {
    try {
      if (existsSync(citiesPath)) {
        citiesCache = JSON.parse(readFileSync(citiesPath, 'utf-8'));
        console.log(`✅ Cities cache loaded: ${citiesCache.provinces?.length || 0} provinces`);
      }
    } catch (error) {
      console.error('❌ Error loading cities cache:', error.message);
    }
  }
  return citiesCache;
};

// پیدا کردن مختصات شهر از cities.json
const findCityCoords = (cityName) => {
  if (!cityName) return null;
  const data = loadCitiesForLookup();
  if (!data?.provinces) return null;

  const target = cityName.toLowerCase().trim();

  // جستجوی دقیق
  for (const province of data.provinces) {
    for (const city of province.cities || []) {
      if (city.name.toLowerCase() === target && city.lat && city.lng) {
        return { lat: city.lat, lng: city.lng };
      }
    }
  }

  // جستجوی partial (شامل)
  for (const province of data.provinces) {
    for (const city of province.cities || []) {
      const cityNameLower = city.name.toLowerCase();
      if (
        (cityNameLower.includes(target) || target.includes(cityNameLower)) &&
        city.lat && city.lng
      ) {
        return { lat: city.lat, lng: city.lng };
      }
    }
  }

  return null;
};

// Decode کردن HTML entities (مثل &#x633; → س)
const decodeHtmlEntities = (str) => {
  if (!str) return '';
  return str
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try { return String.fromCodePoint(parseInt(hex, 16)); }
      catch { return ''; }
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      try { return String.fromCodePoint(parseInt(dec, 10)); }
      catch { return ''; }
    })
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
};


let productsCache = null;

const loadProductsForMatching = () => {
  if (!productsCache) {
    try {
      if (existsSync(productsPath)) {
        const content = readFileSync(productsPath, 'utf-8');
        productsCache = JSON.parse(content);
        console.log(`✅ Products cache loaded: ${productsCache.length} products`);
      }
    } catch (error) {
      console.error('❌ Error loading products cache:', error.message);
    }
  }
  return productsCache || [];
};

const findProductIdByName = (productName) => {
  if (!productName) return '';
  
  const products = loadProductsForMatching();
  const nameLower = productName.toLowerCase().trim();
  
  // جستجوی دقیق
  const exactMatch = products.find(p => p.name.toLowerCase() === nameLower);
  if (exactMatch) return String(exactMatch.id);
  
  // جستجوی partial (شامل)
  const partialMatch = products.find(p => p.name.toLowerCase().includes(nameLower));
  if (partialMatch) return String(partialMatch.id);
  
  // جستجوی معکوس
  const reverseMatch = products.find(p => nameLower.includes(p.name.toLowerCase()));
  if (reverseMatch) return String(reverseMatch.id);
  
  return '';
};


// ═══════════════════════════════════════════════
// نگاشت حرف پلاک به کد (مطابق سامانه)
// ═══════════════════════════════════════════════
const LETTER_TO_CODE = {
  'الف': 1, 'ب': 2, 'پ': 3, 'ت': 4, 'ث': 5, 'ج': 6, 'چ': 7, 'ح': 8, 'خ': 9,
  'د': 10, 'ذ': 11, 'ر': 12, 'ز': 13, 'ژ': 14, 'س': 15, 'ش': 16, 'ص': 17, 'ض': 18,
  'ط': 19, 'ظ': 20, 'ع': 21, 'غ': 22, 'ف': 23, 'ق': 24, 'ک': 25, 'گ': 26,
  'ل': 27, 'م': 28, 'ن': 29, 'و': 30, 'ه': 31, 'ی': 32,
};

// ═══════════════════════════════════════════════
// استخراج پلاک از HTML صفحه جزئیات
// خروجی استاندارد: t2 = کد حرف، t3 = عدد سوم
// ═══════════════════════════════════════════════
const extractPlateFromHtml = (html) => {
  // خروجی: { t1, t2 (کد حرف), t3 (عدد سوم), t4 }
  const result = { t1: '', t2: '', t3: '', t4: '' };
  if (!html) return result;

  // ─── روش ۱: input/select با id Part1-4 ───
  const p1 = html.match(/<input[^>]*id=["']Part1["'][^>]*value=["']([^"']*)["']/i);
  const p2 = html.match(/<input[^>]*id=["']Part2["'][^>]*value=["']([^"']*)["']/i);
  const p4 = html.match(/<input[^>]*id=["']Part4["'][^>]*value=["']([^"']*)["']/i);

  let p3Code = '';
  const selectMatch = html.match(/<select[^>]*id=["']Part3["'][^>]*>([\s\S]*?)<\/select>/i);
  if (selectMatch) {
    const optMatch =
      selectMatch[1].match(/<option[^>]*value=["'](\d+)["'][^>]*selected/i) ||
      selectMatch[1].match(/<option[^>]*selected[^>]*value=["'](\d+)["']/i);
    if (optMatch) p3Code = optMatch[1];
  }

  if (p1 || p2 || p4 || p3Code) {
    result.t1 = p1 ? p1[1].trim() : '';
    result.t4 = p4 ? p4[1].trim() : '';
    result.t2 = p3Code;                    // Part3 = کد حرف
    result.t3 = p2 ? p2[1].trim() : '';    // Part2 = عدد سوم
    return result;
  }

  // ─── روش ۲: استخراج از متن (اگر input نبود) ───
  const pelakSection = html.match(/مشخصات پلاک[\s\S]{0,3000}/i);
  const area = pelakSection ? pelakSection[0] : html;

  // حرف پلاک
  const letterMatch = area.match(/>([اآبپتثجچحخدذرزژسشصضطظعغفقکگلمنوهی])</);
  if (letterMatch) {
    const code = LETTER_TO_CODE[letterMatch[1]];
    if (code) result.t2 = String(code);
  }

  // اعداد پلاک
  const numbers = [];
  const numRegex = />(\d{1,3})</g;
  let m;
  while ((m = numRegex.exec(area)) !== null) {
    numbers.push(m[1]);
  }
  for (const num of numbers) {
    if (num.length === 2 && !result.t1) result.t1 = num;
    else if (num.length === 3 && !result.t4) result.t4 = num;
    else if (!result.t3) result.t3 = num;
  }

  return result;
};



const parseLoadListFromHtml = (html) => {
  const loadList = [];

  if (!html) return loadList;

  // الگوی جدول کالاها: ستون‌ها = نام کالا | نوع بسته‌بندی | تعداد بسته | وزن (تن)
  // نکته: وزن ممکن است در <th> باشد نه <td>
  const findLoadTable = (htmlContent) => {
    // روش ۱: جستجوی جدولی که هدر «نام کالا» دارد
    const tableRegex = /<table[^>]*>([\s\S]*?)<\/table>/gi;
    let tableMatch;

    while ((tableMatch = tableRegex.exec(htmlContent)) !== null) {
      const tableHtml = tableMatch[1];

      // بررسی آیا این جدول کالاها است
      const headerText = decodeHtmlEntities(
        tableHtml.replace(/<[^>]*>/g, ' ').toLowerCase()
      );

      if (
        (headerText.includes('نام کالا') || headerText.includes('وزن')) &&
        (headerText.includes('بسته') || headerText.includes('تعداد'))
      ) {
        return tableHtml;
      }
    }
    return null;
  };

  const extractRows = (tableHtml) => {
    // استخراج tbody اگر وجود دارد، وگرنه کل جدول
    const tbodyMatch = tableHtml.match(/<tbody[^>]*>([\s\S]*?)<\/tbody>/i);
    const bodyContent = tbodyMatch ? tbodyMatch[1] : tableHtml;

    const rowRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
    let rowMatch;
    const rows = [];

    while ((rowMatch = rowRegex.exec(bodyContent)) !== null) {
      const rowHtml = rowMatch[1];

      // فقط ردیف‌هایی که حداقل یک <td> دارند (ردیف‌های داده، نه هدر)
      if (!/<td/i.test(rowHtml)) continue;

      // استخراج سلول‌ها (هم <td> و هم <th>)
      const cellRegex = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
      const cells = [];
      let cellMatch;

      while ((cellMatch = cellRegex.exec(rowHtml)) !== null) {
        const rawText = cellMatch[1].replace(/<[^>]*>/g, ' ');
        const decoded = decodeHtmlEntities(rawText);
        cells.push(decoded);
      }

      if (cells.length >= 1 && cells[0]) {
        rows.push(cells);
      }
    }
    return rows;
  };

  const tableHtml = findLoadTable(html);

  if (tableHtml) {
    const rows = extractRows(tableHtml);

    for (const cells of rows) {
      // ترتیب ستون‌ها: نام کالا | نوع بسته‌بندی | تعداد بسته | وزن
      const name = cells[0] || '';
      const packTypeName = cells[1] || '';
      const boxNum = cells[2] || '1';
      const weight = cells[3] || '0';

      if (!name) continue;

      loadList.push({
        Name: name,
        PackTypeName: packTypeName,  // ← نام بسته‌بندی برای نمایش
        PackTypeId: '',  // ← کد بسته‌بندی (مدیر باید پر کند)
        BoxNum: String(boxNum).replace(/[^\d]/g, '') || '1',
        Wheight: String(weight).replace(/[^\d.]/g, '') || '0',
        ProductId: findProductIdByName(name),
        Description: '',
      });
    }
  }

  return loadList;
};

async function extractCookies(client, url = BASE_URL) {
  try {
    const jar = client?.defaults?.jar;
    if (!jar) {
      log('Cookies', 'jar روی کلاینت وجود ندارد', null, 'error');
      return '';
    }

    // روش ۱: getCookieStringSync (سریع‌ترین و مطمئن‌ترین — در تست کار کرد)
    if (typeof jar.getCookieStringSync === 'function') {
      const str = jar.getCookieStringSync(url);
      if (str && str.trim()) {
        const count = str.split('; ').length;
        log('Cookies', `getCookieStringSync: ${count} کوکی`, null, 'success');
        return str;
      }
    }

    // روش ۲: getCookies با callback (fallback)
    if (typeof jar.getCookies === 'function') {
      const all = await new Promise((resolve, reject) => {
        jar.getCookies(url, (err, cookies) => {
          if (err) reject(err);
          else resolve(cookies || []);
        });
      });

      if (all.length === 0) {
        log('Cookies', 'getCookies: jar خالی است', null, 'warning');
        return '';
      }

      const host = new URL(url).hostname;
      const map = new Map();
      for (const c of all) {
        const domain = String(c.domain || '').replace(/^\./, '');
        if (!domain || host === domain || host.endsWith(`.${domain}`)) {
          map.set(c.key, `${c.key}=${c.value}`);
        }
      }
      const out = [...map.values()].join('; ');
      if (out) log('Cookies', `getCookies: ${map.size} کوکی`, null, 'success');
      else log('Cookies', 'getCookies: هیچ کوکی منطبق یافت نشد', { host }, 'warning');
      return out;
    }

    log('Cookies', 'هیچ متد خواندن کوکی در jar موجود نیست', null, 'error');
    return '';
  } catch (e) {
    log('Cookies', 'خطا در استخراج کوکی', e.message, 'error');
    return '';
  }
}

function validateBarnameData(b, resolvedLocations = null) {
  if (!b) return { valid: false, missingRequired: ['barnameData خالی است'] };

  const missing = [];

  // ─── راننده ───
  if (!b.driverFirstName?.trim()) missing.push('نام راننده');
  if (!b.driverLastName?.trim()) missing.push('نام خانوادگی راننده');
  if (!b.driverNationalCode?.trim()) missing.push('کد ملی راننده');

  // ─── فرستنده ───
  if (!b.senderFirstName?.trim()) missing.push('نام فرستنده');
  if (!b.senderLastName?.trim()) missing.push('نام خانوادگی فرستنده');
  if (!b.senderMobile?.trim()) missing.push('موبایل فرستنده');

  // ─── گیرنده ───
  if (!b.receiverFirstName?.trim()) missing.push('نام گیرنده');
  if (!b.receiverLastName?.trim()) missing.push('نام خانوادگی گیرنده');
  if (!b.receiverMobile?.trim()) missing.push('موبایل گیرنده');

  // ─── مبدأ (flat) ───
  const sourceLocation = resolvedLocations?.source
    || formatLocationForRegister(b.sourceCityName, b.sourceAddress);
  if (!sourceLocation.cityName) missing.push('شهر مبدأ');
  if (!sourceLocation.address) missing.push('آدرس/محله مبدأ');
  if (!b.sourceLatM || !b.sourceLonM) {
    missing.push('مختصات مبدأ (حداقل یک نقطه روی نقشه)');
  }

  // ─── مقصد (flat) ───
  const destinationLocation = resolvedLocations?.destination
    || formatLocationForRegister(b.DestinationCityName, b.DestinationAddress);
  if (!destinationLocation.cityName) missing.push('شهر مقصد');
  if (!destinationLocation.address) missing.push('آدرس/محله مقصد');
  if (!b.destLatM || !b.destLonM) {
    missing.push('مختصات مقصد (حداقل یک نقطه روی نقشه)');
  }

  // ─── پلاک ───
  if (!b.t1?.trim()) missing.push('بخش اول پلاک (t1)');
  if (!b.t2?.trim()) missing.push('بخش دوم پلاک (t2)');
  if (!b.t3?.trim()) missing.push('بخش سوم پلاک (t3 - حرف)');
  if (!b.t4?.trim()) missing.push('بخش چهارم پلاک (t4 - کد ایران)');

  // ─── مالی ───
  if (!b.rent?.trim()) missing.push('کرایه');
  if (!b.value?.trim()) missing.push('ارزش بار');

  // ─── کالاها ───
  if (!Array.isArray(b.loadList) || b.loadList.length === 0) {
    missing.push('لیست کالاها (حداقل یک کالا)');
  }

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
    // اگر آدرس ذخیره‌شده فقط نام شهر/استان باشد، از مختصات انتخاب‌شده روی نقشه
    // نام محله/خیابان را می‌گیریم تا فیلد اجباری سامانه رسمی خالی نماند.
    const registerLocations = await resolveRegisterLocations(barnameData);
    const v = validateBarnameData(barnameData, registerLocations);
    if (!v.valid) {
      log('registerInitial', '❌ فیلدهای missing:', v.missingRequired, 'error');
      log('registerInitial', '📋 ساختار barnameData:', {
        driverFirstName: barnameData.driverFirstName,
        driverLastName: barnameData.driverLastName,
        driverNationalCode: barnameData.driverNationalCode,
        senderFirstName: barnameData.senderFirstName,
        senderLastName: barnameData.senderLastName,
        senderMobile: barnameData.senderMobile,
        receiverFirstName: barnameData.receiverFirstName,
        receiverLastName: barnameData.receiverLastName,
        receiverMobile: barnameData.receiverMobile,
        source: barnameData.source,
        destination: barnameData.destination,
        t1: barnameData.t1,
        t2: barnameData.t2,
        t3: barnameData.t3,
        t4: barnameData.t4,
        rent: barnameData.rent,
        value: barnameData.value,
        loadList: barnameData.loadList?.length || 0,
      }, 'error');
      return botError('validation', `فیلدهای ضروری وجود ندارند: ${v.missingRequired.join('، ')}`, { missingFields: v.missingRequired });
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
    let loginCsrf = extractFromHtml(loginHtml, 'RequestVerificationToken');
    const loginCapText = extractFromHtml(loginHtml, 'DNTCaptchaText');
    const loginCapToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
    const loginCapImg = extractCaptchaImageUrl(loginHtml);

    if (!loginCsrf || !loginCapText || !loginCapToken || !loginCapImg) {
      return botError('login_page', 'استخراج توکن‌های صفحه لاگین ناموفق بود.', { ...quotaInfo(freshQuota) });
    }

    const solvedLogin = await solveCaptcha(loginCapImg, 'login');
    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

    // ─── تعریف loginPayload ───
    const loginPayload = new URLSearchParams({
      NationalCode: nationalCode,
      Password: password,
      DNTCaptchaText: loginCapText,
      DNTCaptchaInputText: solvedLogin,
      DNTCaptchaToken: loginCapToken,
      RequestVerificationToken: loginCsrf,
      CapType: String(CAPTCHA_TYPE),
    });
    


    // ───────── ۶) POST لاگین (۳ تلاش با captcha جدید) ─────────

    let loginRes = null;
    let loginAttempts = 0;

    for (let attempt = 1; attempt <= TIMINGS.MAX_RETRIES; attempt++) {
      loginAttempts = attempt;
      log('Login', `تلاش ${attempt}/${TIMINGS.MAX_RETRIES}`, null, 'info');

      const loginTry = await withRetry(
        () => httpPost(client, URLS.LOGIN_API, loginPayload.toString(), {
          RequestVerificationToken: loginCsrf, Referer: URLS.LOGIN_PAGE,
        }),
        { attempts: 1, label: 'LoginPost', shouldRetry: shouldRetryAny }
      );

      loginRes = loginTry.value;

      // اگر 503 یا captcha reject شد، captcha جدید بگیر
      if (loginRes && (loginRes.status === 503 || 
          (typeof loginRes.data === 'string' && loginRes.data.includes('کد امنیتی صحیح')))) {
        log('Login', `تلاش ${attempt} ناموفق — گرفتن captcha جدید`, null, 'warning');
        
        // صفحه لاگین را دوباره بگیر
        const newLoginPage = await httpGet(client, URLS.LOGIN_PAGE);
        const newCsrf = extractFromHtml(newLoginPage.data, 'RequestVerificationToken');
        const newCapText = extractFromHtml(newLoginPage.data, 'DNTCaptchaText');
        const newCapToken = extractFromHtml(newLoginPage.data, 'DNTCaptchaToken');
        const newCapImg = extractCaptchaImageUrl(newLoginPage.data);
        
        if (newCsrf && newCapText && newCapToken && newCapImg) {
          const newSolved = await solveCaptcha(newCapImg, 'login');
          loginPayload.set('DNTCaptchaText', newCapText);
          loginPayload.set('DNTCaptchaInputText', newSolved);
          loginPayload.set('DNTCaptchaToken', newCapToken);
          loginPayload.set('RequestVerificationToken', newCsrf);
          loginCsrf = newCsrf;
        }
        
        await humanDelay(TIMINGS.REQUEST_DELAY_MS * attempt, TIMINGS.DELAY_JITTER_MS);
        continue;
      }
      
      break;
    }

    if (!loginRes || loginRes.status !== 200) {
      return botError('login', `لاگین ناموفق بود (Status: ${loginRes?.status ?? 'network'}).`,
        { attempts: loginAttempts, ...quotaInfo(freshQuota) });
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
    // شهر در فیلد جداگانه ارسال می‌شود و آدرس فقط شامل محله/منطقه/خیابان است.
    const sourceLocation = registerLocations.source;
    const destinationLocation = registerLocations.destination;

    const registerPayload = new URLSearchParams({
      IsDraft: 'false',
      DestinationAddress: formatAddressWithCity(destinationLocation),
      DestinationCityName: destinationLocation.cityName,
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
      sourceAddress: formatAddressWithCity(sourceLocation),
      sourceLatM: String(barnameData.sourceLatM || ''),
      sourceLonM: String(barnameData.sourceLonM || ''),
      sourceCityName: sourceLocation.cityName,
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
      SelfDeclaredTimeOfStartShipment: getPersianDateTime(30),
      IsCompanySender: String(barnameData.IsCompanySender ?? false),
      IsCompanyReceiver: String(barnameData.IsCompanyReceiver ?? false),
    });

    // ───────── ۹) POST ثبت (۳ تلاش با timeout 90s) ─────────
    registerPhase = 'sent';

    log('RegisterPayload', 'فیلدهای مکانی ارسالی', {
        sourceCityName: registerPayload.get('sourceCityName'),
        sourceAddress: registerPayload.get('sourceAddress'),
        sourceLatM: registerPayload.get('sourceLatM'),
        sourceLonM: registerPayload.get('sourceLonM'),
        sourcePostalCode: registerPayload.get('sourcePostalCode'),
        DestinationCityName: registerPayload.get('DestinationCityName'),
        DestinationAddress: registerPayload.get('DestinationAddress'),
        destLatM: registerPayload.get('destLatM'),
        destLonM: registerPayload.get('destLonM'),
        loadList: registerPayload.get('loadList'),
      }, 'info');

    const regTry = await withRetry(
      () => httpPost(client, URLS.REGISTER_API, registerPayload.toString(), {
        RequestVerificationToken: formCsrf, Referer: URLS.FORM_PAGE,
      }, 90000),  // timeout 90 ثانیه برای ثبت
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
    const isOtpNeeded = inner.obj?.isOtpNeeded !== false;

    if (!documentId) {
      return botError('register', 'شناسه سند از سرور دریافت نشد.', {
        ambiguous: true, ...quotaInfo(freshQuota),
      });
    }

    const sessionCookies = await extractCookies(client, BASE_URL);
    if (!sessionCookies) log('registerInitial', '⚠️ کوکی‌ها خالی هستند', null, 'warning');

    // ═════════ شاخه ۱: نیاز به OTP ندارد → همان‌جا نهایی ═════════
    if (!isOtpNeeded) {
      let trackingCode = '';
      try {
        const tr = await httpPost(client, URLS.TRACKING_API,
          new URLSearchParams({ id: String(documentId) }).toString(),
          { RequestVerificationToken: formCsrf, Referer: URLS.FORM_PAGE });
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
      } catch (e) {
        log('registerInitial', 'کد رهگیری خوانده نشد', e.message, 'warning');
      }

      const lockMs = TIMINGS.POST_SUCCESS_LOCK_MINUTES * 60000;
      await saveUserRecord(nationalCode, {
        nationalCode,
        mobile: barnameData.driverMobile || barnameData.senderMobile || '',
        documentId: String(documentId),
        sessionCookies,
        formCsrfToken: formCsrf,
        capType: String(CAPTCHA_TYPE),
        otpSentAt: '',
        otpValidityMinutes: TIMINGS.OTP_VALIDITY_MINUTES,
        createdAt: Date.now(),
        status: 'completed',
        trackingCode,
        isPostSuccessLocked: lockMs > 0,
        postSuccessLockUntil: lockMs > 0 ? Date.now() + lockMs : '',
      });
      await resetQuotaCounters(nationalCode);

      log('registerInitial', 'ثبت بدون OTP نهایی شد', { documentId, trackingCode }, 'success');

      return {
        success: true,
        message: 'بارنامه بدون نیاز به کد پیامکی ثبت نهایی شد.',
        data: {
          documentId: String(documentId),
          isOtpNeeded: false,
          trackingCode,
          trackingPending: !trackingCode,
          lockDuration: TIMINGS.POST_SUCCESS_LOCK_MINUTES,
          ...quotaInfo(freshQuota),
        },
      };
    }

    // ═════════ شاخه ۲: نیاز به OTP دارد ═════════
    await saveUserRecord(nationalCode, {
      nationalCode,
      mobile: barnameData.driverMobile || barnameData.senderMobile || '',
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

    log('registerInitial', 'ثبت اولیه موفق — منتظر کد پیامکی', { documentId }, 'success');

    return {
      success: true,
      message: 'ثبت اولیه موفق بود. پیامک ارسال شد.',
      data: {
        documentId: String(documentId),
        isOtpNeeded: true,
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
    const { nationalCode, code, manual = false } = otpData || {};
    if (!nationalCode || !code) return botError('validation', 'nationalCode و code الزامی هستند.');

    const quota = await getQuota(nationalCode);
    if (!manual && quota.blockedUntil && new Date(quota.blockedUntil) > new Date()) {
      const hours = Math.ceil((new Date(quota.blockedUntil) - Date.now()) / 3600000);
      return botError('blocked', `حساب حدود ${hours} ساعت مسدود است.`, { blockedUntil: quota.blockedUntil, blockReason: quota.blockReason, remainingBlockHours: hours, ...quotaInfo(quota) });
    }

    const record = await getUserRecord(nationalCode);
    if (!record) return botError('not_found', 'رکوردی یافت نشد. ابتدا درخواست ثبت ارسال کنید.');
    if (!record.sessionCookies || !String(record.sessionCookies).trim()) {
      return botError('session_missing', 'کوکی نشست ذخیره نشده است؛ ثبت اولیه باید دوباره انجام شود.', { retryable: false, documentId: record.documentId });
    }

    const validity = record.otpValidityMinutes || TIMINGS.OTP_VALIDITY_MINUTES;
    if (!manual && isOtpExpired(record.otpSentAt, validity)) {
      const unfulfilled = quota.unfulfilled + 1;
      await patchQuota(nationalCode, { unfulfilled });
      await deleteUserRecord(nationalCode);
      return botError('otp_expired', `مهلت ۵ دقیقه‌ای کد تمام شد.`, { otpRequestsToday: unfulfilled, otpDailyLimit: TIMINGS.DAILY_OTP_LIMIT });
    }


    // ───────── ارسال کد ─────────
    const client = createHttpClient(true);
    if (record.sessionCookies) {
      for (const cookie of String(record.sessionCookies).split('; ')) {
        try { await client.defaults.jar.setCookie(cookie, BASE_URL); }
        catch (e) { log('verifyOtp', 'خطای کوکی', e.message, 'warning'); }
      }
    }

     console.log('🔍[VERIFY_DEBUG]', {
      documentId: record.documentId,
      code,
      url: URLS.OTP_API,
      csrf: record.formCsrfToken ? record.formCsrfToken.slice(0, 20) + '...' : 'MISSING',
      cookiesCount: record.sessionCookies ? record.sessionCookies.split('; ').length : 0,
    });

    const otpRes = await httpPost(client, URLS.OTP_API,
      new URLSearchParams({ docId: record.documentId, code }).toString(),
      { RequestVerificationToken: record.formCsrfToken, Referer: URLS.FORM_PAGE });

    if (otpRes.status !== 200) {
      return botError('unexpected', `خطای موقت سرور سامانه (Status: ${otpRes.status}). چند دقیقه بعد دوباره تلاش کنید.`,
        { retryable: true, serverResponse: safeBody(otpRes.data) });
    }

    let parsed;
    try { parsed = typeof otpRes.data === 'string' ? JSON.parse(otpRes.data) : otpRes.data; }
    catch { return botError('unexpected', 'پاسخ سرور قابل تحلیل نیست.', { retryable: true }); }

    // ───────── کد اشتباه ─────────
    if (!parsed?.success || parsed?.data?.resultCode !== 200) {
      const wrong = quota.wrong + 1;
      await patchQuota(nationalCode, { wrong });
      if (!manual && wrong > TIMINGS.OTP_WRONG_TOLERANCE) {
        const until = hoursFromNow(TIMINGS.BLOCK_HOURS).toISOString();
        await patchQuota(nationalCode, { blockedUntil: until, blockReason: 'otp_wrong_twice' });
        await deleteUserRecord(nationalCode);
        return botError('otp_wrong_blocked', `کد اشتباه؛ حساب ${TIMINGS.BLOCK_HOURS} ساعت مسدود شد.`, { blockedUntil: until, blockReason: 'otp_wrong_twice', remainingBlockHours: TIMINGS.BLOCK_HOURS, otpWrongCount: wrong });
      }
      return botError('otp_wrong', 'کد واردشده اشتباه است.', { otpWrongCount: wrong, documentId: record.documentId, canRetryCode: true });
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


// ═══════════════════════════════════════════════
// گرفتن آخرین بارنامه از سامانه
// ═══════════════════════════════════════════════
export async function fetchLastBarname(nationalCode, password) {
  let phase = 'idle';

  try {
    await connectRedis();

    if (!nationalCode || !password) {
      return botError('validation', 'کد ملی و رمز عبور الزامی هستند.');
    }

    const client = createHttpClient(false);

    // ───────── مرحله ۱: لاگین ─────────
    phase = 'login';
    const loginPageTry = await withRetry(() => httpGet(client, URLS.LOGIN_PAGE), {
      attempts: TIMINGS.MAX_RETRIES,
      base: TIMINGS.RETRY_BASE_MS,
      cap: TIMINGS.RETRY_CAP_MS,
      label: 'LoginPage',
      shouldRetry: shouldRetryAny,
    });

    const loginPage = loginPageTry.value;
    if (!loginPage || loginPage.status !== 200) {
      return botError('login_page', `دریافت صفحه لاگین ناموفق بود (Status: ${loginPage?.status ?? 'network'}).`);
    }

    const loginHtml = loginPage.data;
    let loginCsrf = extractFromHtml(loginHtml, 'RequestVerificationToken');
    const loginCapText = extractFromHtml(loginHtml, 'DNTCaptchaText');
    const loginCapToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
    const loginCapImg = extractCaptchaImageUrl(loginHtml);

    if (!loginCsrf || !loginCapText || !loginCapToken || !loginCapImg) {
      return botError('login_page', 'استخراج توکن‌های صفحه لاگین ناموفق بود.');
    }

    const solvedLogin = await solveCaptcha(loginCapImg, 'login');
    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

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
        RequestVerificationToken: loginCsrf,
        Referer: URLS.LOGIN_PAGE,
      }),
      { attempts: TIMINGS.MAX_RETRIES, label: 'LoginPost', shouldRetry: shouldRetryAny }
    );

    const loginRes = loginTry.value;
    if (!loginRes || loginRes.status !== 200) {
      return botError('login', `لاگین ناموفق بود (Status: ${loginRes?.status ?? 'network'}).`);
    }

    const loginData = loginRes.data;
    if (typeof loginData === 'object' && loginData !== null && loginData.success !== true) {
      return botError('login', loginData.message || 'کد ملی یا رمز عبور اشتباه است.', { retryable: false });
    }
    if (typeof loginData === 'string' && loginData.includes('ورود به سامانه')) {
      return botError('login', 'کد ملی، رمز عبور یا کپچا اشتباه است.', { retryable: false });
    }

    await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

    // ───────── مرحله ۲: رفتن به صفحه تاریخچه برای گرفتن CSRF token ─────────
    phase = 'history_page';
    const historyPageTry = await withRetry(() => httpGet(client, URLS.HISTORY_PAGE), {
      attempts: TIMINGS.MAX_RETRIES,
      label: 'HistoryPage',
      shouldRetry: shouldRetryAny,
    });

    const historyPage = historyPageTry.value;
    if (!historyPage || historyPage.status !== 200) {
      return botError('history_page', `دریافت صفحه تاریخچه ناموفق بود (Status: ${historyPage?.status ?? 'network'}).`);
    }

    const historyHtml = historyPage.data;
    const historyCsrf = extractFromHtml(historyHtml, 'RequestVerificationToken');

    if (!historyCsrf) {
      return botError('history_page', 'استخراج توکن CSRF از صفحه تاریخچه ناموفق بود.');
    }

    // ───────── مرحله ۳: درخواست به API تاریخچه ─────────
    phase = 'fetch_history';
    const historyPayload = {
      function: 'GetHistoryFirstList',
      fromDate: '',
      toDate: '',
      senderName: '',
      receiverName: '',
      driverName: '',
      driverNationalCode: null,
      sourceAddress: '',
      destAddress: '',
      docNo: '',
      type: 0,  // بارنامه‌های واقعی
      irCarTag1: '',
      irCarTag2: '',
      irCarTag3: '',
      irCarTag4: '',
      freeZoneId: '',
      freeZoneTwoDigit: '',
      freeZoneNo: '',
      HasFreezone: false,
    };

    const historyRes = await httpPost(
      client,
      URLS.HISTORY_API,
      new URLSearchParams({
        draw: '1',
        start: '0',
        length: '1',  // فقط یک بارنامه (آخرین)
        data: JSON.stringify([historyPayload]),
      }).toString(),
      {
        RequestVerificationToken: historyCsrf,
        Referer: URLS.HISTORY_PAGE,
        'X-Requested-With': 'XMLHttpRequest',
      }
    );

    if (!historyRes || historyRes.status !== 200) {
      return botError('fetch_history', `دریافت تاریخچه ناموفق بود (Status: ${historyRes?.status ?? 'network'}).`);
    }

    const historyData = historyRes.data;
    let parsed;
    try {
      parsed = typeof historyData === 'string' ? JSON.parse(historyData) : historyData;
    } catch {
      return botError('fetch_history', 'پاسخ سرور قابل تحلیل نیست.');
    }

    // بررسی آیا بارنامه‌ای وجود دارد
    if (!parsed?.data || !Array.isArray(parsed.data) || parsed.data.length === 0) {
      return botError('no_barname', 'هیچ بارنامه‌ای برای این کاربر ثبت نشده است. لطفاً اطلاعات را دستی وارد کنید.', { retryable: false });
    }

    // گرفتن آخرین بارنامه (اولین آیتم)
    const lastBarname = parsed.data[0];

    // ═══════════ lookup مختصات مبدأ و مقصد از cities.json ═══════════
    const srcCoords = findCityCoords(lastBarname.sourceCityName);
    const dstCoords = findCityCoords(lastBarname.destCityName);

    log('fetchLastBarname', `مختصات مبدأ: ${lastBarname.sourceCityName} → ${srcCoords ? `${srcCoords.lat},${srcCoords.lng}` : 'یافت نشد'}`, null, 'info');
    log('fetchLastBarname', `مختصات مقصد: ${lastBarname.destCityName} → ${dstCoords ? `${dstCoords.lat},${dstCoords.lng}` : 'یافت نشد'}`, null, 'info');




    // ═══════════ ۱) دریافت صفحهٔ جزئیات (فقط برای لیست کالاها — server-rendered) ═══════════
    let loadList = [];
    try {
      const detailRes = await httpPost(
        client,
        `${BASE_URL}/Barname/History/RealBarnameDetail`,
        new URLSearchParams({ id: String(lastBarname.id) }).toString(),
        {
          RequestVerificationToken: historyCsrf,
          Referer: URLS.HISTORY_PAGE,
        }
      );
      if (detailRes && detailRes.status === 200) {
        loadList = parseLoadListFromHtml(String(detailRes.data || ''));
        log('fetchLastBarname', `لیست کالاها: ${loadList.length} کالا`, null, 'success');
        if (loadList.length > 0) {
          log('fetchLastBarname', `نمونه کالا: ${JSON.stringify(loadList[0])}`, null, 'info');
        }
      }
    } catch (error) {
      log('fetchLastBarname', `خطا در لیست کالاها: ${error.message}`, null, 'warning');
    }

    // ═══════════ ۲) دریافت JSON جزئیات (پلاک + همهٔ فیلدها) ═══════════
    let detail = null;
    try {
      const detailJsonRes = await httpGet(
        client,
        `${BASE_URL}/Barname/History/GetDailyBarnameDetail?id=${lastBarname.id}`,
        {
          RequestVerificationToken: historyCsrf,
          Referer: URLS.HISTORY_PAGE,
          'X-Requested-With': 'XMLHttpRequest',
          Accept: 'application/json, text/javascript, */*; q=0.01',
        }
      );
      if (detailJsonRes && detailJsonRes.status === 200) {
        const d = typeof detailJsonRes.data === 'string' ? JSON.parse(detailJsonRes.data) : detailJsonRes.data;
        if (d?.resultCode === 200 && d?.obj) {
          detail = d.obj;
          log('fetchLastBarname',
            `پلاک از API: ${detail.t1} | حرف=${detail.t3} | وسط=${detail.t2} | ایران=${detail.t4}`,
            null, 'success');
        }
      }
    } catch (error) {
      log('fetchLastBarname', `خطا در GetDailyBarnameDetail: ${error.message}`, null, 'warning');
    }

    const src = detail || lastBarname;

    // ═══════════ ۳) ساخت نتیجه — ترتیب دقیقاً مطابق سامانه ═══════════
    // t1=عدد اول | t2=عدد وسط | t3=کد حرف | t4=کد ایران
    const result = {
      senderFirstName: src.senderFirstName || lastBarname.senderFirstName || '',
      senderLastName: src.senderLastName || lastBarname.senderLastName || '',
      receiverFirstName: src.receiverFirstName || lastBarname.receiverFirstName || '',
      receiverLastName: src.receiverLastName || lastBarname.receiverLastName || '',
      driverFullName: src.driverFullName || lastBarname.driverFullName || '',
      driverNationalCode: src.driverNationalCode || lastBarname.driverNationalCode || '',
      t1: String(src.t1 ?? lastBarname.t1 ?? ''),
      t2: String(src.t2 ?? lastBarname.t2 ?? ''),   // عدد وسط (32)
      t3: String(src.t3 ?? lastBarname.t3 ?? ''),   // کد حرف (21 = ع)
      t4: String(src.t4 ?? lastBarname.t4 ?? ''),
      truckTagType: src.truckTagType ?? lastBarname.truckTagType ?? false,
      value: String(src.value ?? lastBarname.value ?? '0'),
      insuranceValue: String(src.insuranceValue ?? lastBarname.insuranceValue ?? '0'),
      sourceCityName: src.sourceCityName || lastBarname.sourceCityName || '',
      sourceStateName: src.sourceStateName || lastBarname.sourceStateName || '',
      sourceAddress: src.sourceAddress || lastBarname.sourceAddress || '',
      destCityName: src.destCityName || lastBarname.destCityName || '',
      destStateName: src.destStateName || lastBarname.destStateName || '',
      destAddress: src.destAddress || lastBarname.destAddress || '',
      docNo: src.docNo || lastBarname.docNo || '',
      barnameId: lastBarname.id,
      sourceLat: srcCoords?.lat || null,
      sourceLng: srcCoords?.lng || null,
      destLat: dstCoords?.lat || null,
      destLng: dstCoords?.lng || null,
      loadList,
    };






    // split driverFullName به firstName و lastName
    const nameParts = result.driverFullName.split(' ');
    result.driverFirstName = nameParts[0] || '';
    result.driverLastName = nameParts.slice(1).join(' ') || '';

    log('fetchLastBarname', 'آخرین بارنامه با موفقیت دریافت شد', { barnameId: result.barnameId }, 'success');

    return {
      success: true,
      message: 'اطلاعات آخرین بارنامه با موفقیت دریافت شد.',
      data: result,
    };

  } catch (error) {
    log('fetchLastBarname', 'خطای غیرمنتظره', error.message, 'error');
    return botError('unexpected', `خطای غیرمنتظره: ${error.message}`, {
      ambiguous: phase === 'fetch_history',
      details: { code: error.code || null },
    });
  }
}


export { cleanupExpiredRecords } from './redis-manager.js';

export const resetDriverQuota = async (nationalCode) => {
  await connectRedis();
  await patchQuota(nationalCode, { blockedUntil: '', blockReason: '' });
  await resetQuotaCounters(nationalCode);
};