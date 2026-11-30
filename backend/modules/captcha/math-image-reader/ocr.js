import { createWorker } from 'tesseract.js';
import { TRAINEDDATA_DIR } from './paths.js';

let worker = null;
let workerPromise = null;

let queue = Promise.resolve();
let closing = false;

const LANGUAGES = 'fas+eng';
const WHITELIST = '0123456789۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩+-−';

async function getWorker() {
  if (worker) return worker;

  if (!workerPromise) {
    workerPromise = createWorker(LANGUAGES, 1, {
      // ✅ کلیدی: کش traineddata فقط پوشه‌ی کپچا
      // فایل‌های موجود آنجا دوباره استفاده می‌شوند و هیچ فایلی
      // در cwd ساخته یا دانلود نمی‌شود
      cachePath: TRAINEDDATA_DIR,
      logger: () => {},
    })
      .then(async instance => {
        await instance.setParameters({
          tessedit_char_whitelist: WHITELIST,
          preserve_interword_spaces: '1',
          tessedit_pageseg_mode: '7',
        });

        worker = instance;
        return instance;
      })
      .catch(error => {
        workerPromise = null;
        throw error;
      });
  }

  return workerPromise;
}

export { getWorker };

export async function recognizeSingleChar(imageBuffer) {
  const instance = await getWorker();

  await instance.setParameters({ tessedit_pageseg_mode: '10' });
  const result = await instance.recognize(imageBuffer);
  await instance.setParameters({ tessedit_pageseg_mode: '7' });

  const raw = (result.data.text || '').trim();
  const cleaned = raw.replace(/[^0-9۰-۹٠-٩+\-−]/g, '');

  return {
    text: cleaned,
    confidence: Number(result.data.confidence ?? 0),
  };
}

export async function recognizeImage(image, options = {}) {
  if (closing) throw new Error('OCR_CLEANUP_IN_PROGRESS');

  const task = queue.then(async () => {
    const instance = await getWorker();
    const result = await instance.recognize(image);

    return {
      text: result.data.text || '',
      confidence: Number(result.data.confidence ?? 0),
    };
  });

  queue = task.catch(() => {});

  const timeout = options.timeout ?? 15000;
  let timer;

  try {
    return await Promise.race([
      task,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error('OCR_TIMEOUT')), timeout);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export async function cleanupOCR() {
  if (closing) return;

  closing = true;

  try {
    await queue;
    if (worker) await worker.terminate();
  } finally {
    worker = null;
    workerPromise = null;
    queue = Promise.resolve();
    closing = false;
  }
}