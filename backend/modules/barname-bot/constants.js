export const BASE_URL = 'https://barname.utcms.ir';

export const URLS = {
  LOGIN_PAGE: `${BASE_URL}/Barname/Account/Login`,
  LOGIN_API: `${BASE_URL}/Barname/Account/OldLogin`,
  FORM_PAGE: `${BASE_URL}/Barname/Document/HagigiHogugi`,
  REGISTER_API: `${BASE_URL}/Barname/Document/UpdateRegisterNewOld`,
  OTP_API: `${BASE_URL}/Barname/Document/IssueDocumentByOtpNew`,
  TRACKING_API: `${BASE_URL}/Barname/Document/showTrackingCode`,
  CAPTCHA_IMAGE: `${BASE_URL}/DNTCaptchaImage/Show`,
};

export const REDIS_KEYS = {
  USER_PREFIX: 'barname:user:',
  QUOTA_PREFIX: 'barname:quota:',
};

export const TIMINGS = {
  OTP_VALIDITY_MINUTES: 5,

  // قوانین واقعی سامانه
  DAILY_OTP_LIMIT: 2,          // ۳ درخواست بی‌پاسخ در روز
  OTP_WRONG_TOLERANCE: 1,      // یک بار اشتباه بخشیده می‌شود
  BLOCK_HOURS: 10,             // مسدودی ۱۰ ساعته
  POST_SUCCESS_LOCK_MINUTES: Number(process.env.BOT_POST_SUCCESS_LOCK ?? 15),

  RECORD_TTL_SECONDS: 1800,

  REQUEST_DELAY_MS: 700,
  DELAY_JITTER_MS: 400,

  MAX_RETRIES: 3,              // حداکثر ۳ تلاش برای هر مرحله
  RETRY_BASE_MS: 1000,
  RETRY_CAP_MS: 4000,

  HTTP_TIMEOUT_MS: 30000,
  CAPTCHA_TIMEOUT_MS: 25000,
};

export const CAPTCHA_TYPE = 1;

export const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
  'Accept-Language': 'fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Cache-Control': 'max-age=0',
};

export const AJAX_HEADERS = {
  'User-Agent': DEFAULT_HEADERS['User-Agent'],
  'Accept': 'application/json, text/javascript, */*; q=0.01',
  'Accept-Language': 'fa-IR,fa;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
  'X-Requested-With': 'XMLHttpRequest',
  'Origin': BASE_URL,
  'Sec-Fetch-Dest': 'empty',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Site': 'same-origin',
};