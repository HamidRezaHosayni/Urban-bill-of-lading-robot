import { dirname, join, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

// ✅ مسیر خودِ ماژول: .../modules/captcha/math-image-reader
export const MODULE_DIR = dirname(fileURLToPath(import.meta.url));

// ✅ ریشه‌ی پوشه‌ی کپچا: .../modules/captcha
export const CAPTCHA_ROOT = dirname(MODULE_DIR);

// ✅ مدل الگوها همیشه از پوشه‌ی کپچا خوانده می‌شود
export const TEMPLATES_FILE = join(CAPTCHA_ROOT, 'templates.json');

// ✅ کش traineddata همیشه پوشه‌ی کپچا است
export const TRAINEDDATA_DIR = CAPTCHA_ROOT;

// ✅ مسیر پیش‌فرض تصاویر دیباگ
export const DEFAULT_DEBUG_DIR = join(CAPTCHA_ROOT, 'debug-images');

// مسیر نسبی → نسبت به پوشه‌ی کپچا | مسیر مطلق → بدون تغییر
export function resolveInCaptchaRoot(p) {
  if (!p) return DEFAULT_DEBUG_DIR;
  return isAbsolute(p) ? p : resolve(CAPTCHA_ROOT, p);
}