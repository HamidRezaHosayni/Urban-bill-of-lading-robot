import { logInfo, logSuccess, logWarning, logError } from './logger_service.js';

const TAG = '🔐[OTP]';

const stamp = () => new Date().toISOString();
const consoleOn = () => (process.env.OTP_CONSOLE_LOG ?? 'true') !== 'false';

export const isVerbose = () => process.env.OTP_VERBOSE === 'true';

export const maskUrl = (u) => String(u ?? '').replace(/password=[^&]*/i, 'password=***');

const LEVEL_MARK = { error: '✖', warn: '⚠', success: '✓', info: '▸' };

const safeStringify = (value) => {
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    try { return String(value); } catch { return '[unserializable]'; }
  }
};

export const trace = async ({
  stage,
  level = 'info',
  driverId = null,
  documentId = null,
  message,
  meta = {},
} = {}) => {
  try {
    const safeMeta = meta && typeof meta === 'object' ? meta : {};
    const text = String(message ?? '');

    const d = driverId ? ` driver=${String(driverId).slice(-8)}` : '';
    const doc = documentId ? ` doc=${documentId}` : '';
    const nc = safeMeta.nationalCode ? ` nc=${safeMeta.nationalCode}` : '';
    const mark = LEVEL_MARK[level] ?? LEVEL_MARK.info;

    const line = `${TAG} ${stamp()} ${mark} [${stage}]${d}${doc}${nc} ${text}`;

    if (consoleOn()) {
      if (level === 'error') console.error(line);
      else if (level === 'warn') console.warn(line);
      else console.log(line);

      if (Object.keys(safeMeta).length > 0) {
        if (isVerbose()) console.log(safeStringify(safeMeta));
        else console.log(safeMeta);
      }
    }

    const fn =
      level === 'error' ? logError
        : level === 'warn' ? logWarning
          : level === 'success' ? logSuccess
            : logInfo;

    await fn({
      module: 'otp',
      action: String(stage || 'unknown'),
      message: text,
      meta: {
        stage: String(stage || 'unknown'),
        driverId: driverId ? String(driverId) : null,
        documentId: documentId || null,
        ...safeMeta,
      },
    });
  } catch (err) {
    try {
      console.error(`${TAG} ${stamp()} ✖ [trace.internal] ${err?.message || err}`);
    } catch {
      /* لاگ هرگز نباید برنامه را متوقف کند */
    }
  }
};

export default trace;