import { processImage, cleanupBrowser } from './imageProcessor.js';
import { recognizeImage, cleanupOCR } from './ocr.js';
import { parseExpression } from './parser.js';
import { calculate } from './calculator.js';
import { segmentCharacters } from './charSegmenter.js';
import {
  getGlyphVector,
  loadTemplates,
  matchGlyph,
} from './templateMatcher.js';
import { logError, flushErrorLog } from './logger.js';

const MIN_SIMILARITY = 0.78;

function createResponse({
  success = false,
  result = null,
  expression = null,
  confidence = null,
  error = null,
  method = null,
} = {}) {
  return { success, result, expression, confidence, error, method };
}

function normalizeConfidence(value) {
  const c = Number(value);
  if (!Number.isFinite(c)) return 0;
  return Math.max(0, Math.min(1, c / 100));
}

async function tryTemplateRead(image) {
  const templates = loadTemplates();
  if (!templates) return null;

  const charImages = await segmentCharacters(image);
  if (charImages.length !== 3) return null;

  const chars = [];
  const sims = [];

  for (let i = 0; i < charImages.length; i++) {
    const vector = await getGlyphVector(charImages[i]);
    const best = matchGlyph(vector, templates);

    if (!best || best.similarity < MIN_SIMILARITY) return null;

    chars.push(best.label);
    sims.push(best.similarity);
  }

  const expressionText = chars.join('');
  const parsed = parseExpression(expressionText);
  if (!parsed) return null;

  return {
    parsed,
    expressionText,
    confidence: sims.reduce((a, b) => a + b, 0) / sims.length,
  };
}

export async function mathImageReader(options = {}) {
  const url = typeof options?.url === 'string' ? options.url.trim() : '';

  if (!url) {
    logError('validate', 'INVALID_URL');
    return createResponse({ error: 'INVALID_URL' });
  }

  let imageData;

  try {
    imageData = await processImage(url, {
      width: options.width,
      height: options.height,
      fullPage: options.fullPage,
      selector: options.selector,
      timeout: options.pageTimeout,
      waitAfterLoad: options.waitAfterLoad,
      saveImages: options.saveImages ?? false,
      saveImagesDir: options.saveImagesDir ?? 'debug-images',
    });
  } catch (error) {
    const allowedErrors = [
      'INVALID_URL', 'IMAGE_TOO_LARGE', 'PAGE_TIMEOUT',
      'PAGE_CAPTURE_FAILED', 'BROWSER_FAILED', 'IMAGE_PROCESSING_FAILED',
    ];
    const code = allowedErrors.includes(error.code)
      ? error.code : 'PAGE_CAPTURE_FAILED';

    logError('capture', code, { url, message: error.message });
    return createResponse({ error: code });
  }

  // ===== روش اول: تطبیق الگو =====
  for (const image of imageData.images) {
    try {
      const res = await tryTemplateRead(image);
      if (!res) continue;

      const result = calculate(res.parsed);

      return createResponse({
        success: true,
        result,
        expression: res.expressionText,
        confidence: res.confidence,
        method: 'template',
      });
    } catch (error) {
      logError('template', 'TEMPLATE_READ_FAILED', {
        url,
        message: error.message,
      });
    }
  }

  // ===== روش دوم: OCR (fallback) =====
  let lastRawText = '';

  for (const image of imageData.images) {
    let ocrResult;

    try {
      ocrResult = await recognizeImage(image, {
        timeout: options.ocrTimeout,
      });
    } catch {
      continue;
    }

    lastRawText = ocrResult.text;
    if (!ocrResult.text.trim()) continue;

    const parsed = parseExpression(ocrResult.text);
    if (!parsed) continue;

    try {
      const result = calculate(parsed);

      return createResponse({
        success: true,
        result,
        expression: `${parsed.firstNumber} ${parsed.operator} ${parsed.secondNumber}`,
        confidence: normalizeConfidence(ocrResult.confidence),
        method: 'ocr',
      });
    } catch {
      logError('calculate', 'CALCULATION_FAILED', { url });
      return createResponse({ error: 'CALCULATION_FAILED' });
    }
  }

  const code = lastRawText.trim() ? 'INVALID_EXPRESSION' : 'OCR_FAILED';
  logError('read', code, { url, rawText: lastRawText });

  return createResponse({ error: code });
}

export async function cleanup() {
  await Promise.allSettled([cleanupOCR(), cleanupBrowser()]);
  await flushErrorLog();
}

export default mathImageReader;