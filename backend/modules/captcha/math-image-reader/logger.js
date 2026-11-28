import { appendFile, mkdir, stat, rename } from 'fs/promises';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const LOG_DIR = join(dirname(fileURLToPath(import.meta.url)), 'logs');
const LOG_FILE = join(LOG_DIR, 'errors.log');
const MAX_SIZE = 5 * 1024 * 1024;

let queue = Promise.resolve();
let prepared = false;

async function prepare() {
  if (prepared) return;

  await mkdir(LOG_DIR, { recursive: true });

  try {
    const s = await stat(LOG_FILE);
    if (s.size > MAX_SIZE) {
      await rename(LOG_FILE, LOG_FILE + '.old');
    }
  } catch {}

  prepared = true;
}

export function logError(stage, code, details = {}) {
  const line = JSON.stringify({
    time: new Date().toISOString(),
    stage,
    code,
    ...details,
  }) + '\n';

  queue = queue
    .then(async () => {
      await prepare();
      await appendFile(LOG_FILE, line);
    })
    .catch(() => {});
}

export function flushErrorLog() {
  return queue;
}