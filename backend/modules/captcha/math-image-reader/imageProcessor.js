import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';

let browserInstance = null;
let browserPromise = null;
let saveCounter = 0;

const MAX_SCREENSHOT_SIZE = 10 * 1024 * 1024;
const MAX_PIXELS = 20_000_000;
const MIN_OCR_WIDTH = 800;

const REAL_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const REAL_HEADERS = {
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
  'Accept-Language': 'en-US,en;q=0.9,fa;q=0.8',
  'Accept-Encoding': 'gzip, deflate, br',
  'Connection': 'keep-alive',
  'Upgrade-Insecure-Requests': '1',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'none',
  'Sec-Fetch-User': '?1',
  'Cache-Control': 'max-age=0',
};

function createError(code) {
  const error = new Error(code);
  error.code = code;
  return error;
}

function validateUrl(value) {
  try {
    const url = new URL(value);

    if (!['http:', 'https:'].includes(url.protocol)) throw new Error();
    if (url.username || url.password) throw new Error();

    return url.href;
  } catch {
    throw createError('INVALID_URL');
  }
}

async function getBrowser() {
  if (browserInstance?.isConnected()) return browserInstance;

  if (!browserPromise) {
    browserPromise = chromium.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-dev-shm-usage',
        '--disable-blink-features=AutomationControlled',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-infobars',
        '--window-size=1920,1080',
      ],
    }).then(browser => {
      browserInstance = browser;

      browser.on('disconnected', () => {
        browserInstance = null;
        browserPromise = null;
      });

      return browser;
    }).catch(() => {
      browserPromise = null;
      throw createError('BROWSER_FAILED');
    });
  }

  return browserPromise;
}

function isImageBuffer(buffer) {
  if (!buffer || buffer.length < 8) return false;

  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4E && buffer[3] === 0x47) return 'png';
  if (buffer[0] === 0xFF && buffer[1] === 0xD8) return 'jpeg';
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return 'gif';

  return false;
}

// ✅ تنها تابع ذخیره‌ی تصویر — فقط یک بار در هر فراخوانی صدا زده می‌شود
async function saveDebugImage(buffer, name, dir, format = 'png') {
  try {
    await mkdir(dir, { recursive: true });
    saveCounter += 1;
    const file = join(dir, `${name}-${Date.now()}-${saveCounter}.${format}`);
    await writeFile(file, buffer);
  } catch {}
}

async function capturePage(url, options = {}) {
  const browser = await getBrowser();
  const timeout = options.timeout ?? 20000;

  const context = await browser.newContext({
    viewport: {
      width: options.width ?? 1920,
      height: options.height ?? 1080,
    },
    deviceScaleFactor: 1,
    userAgent: REAL_USER_AGENT,
    locale: 'en-US',
    timezoneId: 'Asia/Tehran',
    extraHTTPHeaders: REAL_HEADERS,
    javaScriptEnabled: true,
    bypassCSP: true,
  });

  const page = await context.newPage();

  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'webdriver', { get: () => false });
    Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
    Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en', 'fa'] });
  });

  try {
    page.setDefaultNavigationTimeout(timeout);
    page.setDefaultTimeout(timeout);

    const response = await page.goto(url, {
      waitUntil: 'domcontentloaded',
      timeout,
    });

    if (!response) throw createError('PAGE_CAPTURE_FAILED');
    if (response.status() >= 400) throw createError('PAGE_CAPTURE_FAILED');

    const bodyBuffer = await response.body();
    const imageFormat = isImageBuffer(bodyBuffer);

    if (imageFormat) {
      if (bodyBuffer.length > MAX_SCREENSHOT_SIZE) {
        throw createError('IMAGE_TOO_LARGE');
      }

      // ✅ فقط تصویر کامل کپچا (کل عبارت) — یک فایل
      if (options.saveImages) {
        await saveDebugImage(bodyBuffer, 'captcha', options.saveImagesDir, imageFormat);
      }

      return { buffer: bodyBuffer, source: 'direct-image' };
    }

    if (options.waitAfterLoad > 0) {
      await page.waitForTimeout(options.waitAfterLoad);
    }

    let screenshot;

    if (options.selector) {
      const element = page.locator(options.selector);
      await element.waitFor({ state: 'visible', timeout });

      screenshot = await element.screenshot({
        type: 'png',
        animations: 'disabled',
        timeout,
      });

    } else {
      if (options.fullPage !== false) {
        const dimensions = await page.evaluate(() => ({
          width: Math.max(
            document.documentElement.scrollWidth,
            document.body?.scrollWidth || 0
          ),
          height: Math.max(
            document.documentElement.scrollHeight,
            document.body?.scrollHeight || 0
          ),
        }));

        if (dimensions.width * dimensions.height > MAX_PIXELS) {
          throw createError('IMAGE_TOO_LARGE');
        }
      }

      screenshot = await page.screenshot({
        type: 'png',
        fullPage: options.fullPage ?? true,
        animations: 'disabled',
        timeout,
      });
    }

    if (screenshot.length > MAX_SCREENSHOT_SIZE) {
      throw createError('IMAGE_TOO_LARGE');
    }

    // ✅ فقط یک فایل از صفحه
    if (options.saveImages) {
      await saveDebugImage(screenshot, 'captcha', options.saveImagesDir);
    }

    return { buffer: screenshot, source: 'screenshot' };

  } catch (error) {
    if (error.code) throw error;

    if (error.name === 'TimeoutError') {
      throw createError('PAGE_TIMEOUT');
    }

    throw createError('PAGE_CAPTURE_FAILED');

  } finally {
    await page.close().catch(() => {});
    await context.close().catch(() => {});
  }
}

async function preprocessImage(buffer) {
  let metadata;

  try {
    metadata = await sharp(buffer, {
      limitInputPixels: MAX_PIXELS,
    }).metadata();
  } catch {
    throw createError('IMAGE_PROCESSING_FAILED');
  }

  if (!metadata.width || !metadata.height) {
    throw createError('IMAGE_PROCESSING_FAILED');
  }

  if (metadata.width * metadata.height > MAX_PIXELS) {
    throw createError('IMAGE_TOO_LARGE');
  }

  const scale = metadata.width < MIN_OCR_WIDTH
    ? Math.min(8, Math.ceil(MIN_OCR_WIDTH / metadata.width))
    : 1;

  const targetWidth = Math.min(metadata.width * scale, 2000);

  const createBase = () => sharp(buffer)
    .flatten({ background: '#ffffff' })
    .grayscale()
    .resize({ width: targetWidth });

  const thresholdMid = await createBase().threshold(140).png().toBuffer();
  const thresholdLow = await createBase().threshold(110).png().toBuffer();
  const normal = await createBase().normalize().png().toBuffer();

  return {
    images: [thresholdMid, thresholdLow, normal],
    metadata: {
      width: metadata.width,
      height: metadata.height,
      format: metadata.format,
    },
  };
}

export async function processImage(url, options = {}) {
  const validUrl = validateUrl(url);

  const { buffer, source } = await capturePage(validUrl, {
    timeout: options.timeout ?? 20000,
    width: options.width ?? 1920,
    height: options.height ?? 1080,
    fullPage: options.fullPage ?? true,
    selector: options.selector,
    waitAfterLoad: options.waitAfterLoad ?? 500,
    saveImages: options.saveImages ?? false,
    saveImagesDir: options.saveImagesDir ?? 'debug-images',
  });

  const processed = await preprocessImage(buffer);

  return { ...processed, source };
}

export async function cleanupBrowser() {
  if (browserPromise) {
    await browserPromise.catch(() => {});
  }

  if (browserInstance) {
    await browserInstance.close().catch(() => {});
  }

  browserInstance = null;
  browserPromise = null;
}