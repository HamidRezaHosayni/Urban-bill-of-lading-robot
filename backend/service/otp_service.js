import axios from 'axios';
import { DriverModel } from '../model/driverModel.js';
import { OtpInboxModel } from '../model/otpInboxModel.js';
import { verifyOtp } from '../modules/barname-bot/index.js';
import { getUserRecord, getQuota } from '../modules/barname-bot/redis-manager.js';
import { mapVerifyResultToPatch, serverMessageOf } from '../route/otp/function.js';
import { otpCounters, bumpOtpWrong, resetOtpWrong,incrementDailySend } from './driver_service.js';
import { trace, maskUrl } from './otp_trace.js';

const TEHRAN_OFFSET_MS = 3.5 * 3600 * 1000;
const STALE_VERIFY_MS = 90000;
const MIN_POLL_MS = 15000;
const OTP_FIELDS = 'otpRequestDay otpReqCount otpUnfulfilledToday otpWrongToday';

const cfg = () => ({
  provider: process.env.OTP_PROVIDER === 'soap' ? 'soap' : 'url',
  panelUrl: process.env.SMS_PANEL_URL || 'http://www.tsms.ir/url/recived_sms_xml.php',
  panelUser: process.env.SMS_PANEL_USERNAME || '',
  panelPass: process.env.SMS_PANEL_PASSWORD || '',
  panelLine: process.env.SMS_PANEL_NUMBER || '',
  dateMode: process.env.SMS_PANEL_DATE_MODE === 'today' ? 'today' : 'none',
  soapWsdl: process.env.SOAP_WSDL || 'http://www.tsms.ir/soapWSDL/?wsdl',
  pollMs: Math.max(MIN_POLL_MS, Number(process.env.OTP_POLL_MS) || 60000),
  immediateDelayMs: Math.max(0, Number(process.env.OTP_IMMEDIATE_DELAY_MS) || 1500),
  codeLen: Number(process.env.OTP_CODE_LENGTH) || 6,
  preToleranceMs: Number(process.env.OTP_PRE_TOLERANCE_MS) || 30000,
});

let autoOverride = null;
let providerOverride = null;
let watcherTimer = null;
let immediateTimer = null;
let ticking = false;
let tickCount = 0;
let lastTickAt = null;
let soapClient = null;
const inFlight = new Set();

const isAutoFetch = () => (autoOverride !== null ? autoOverride : (process.env.OTP_AUTO_FETCH ?? 'true') !== 'false');
const provider = () => providerOverride || cfg().provider;
const humanInterval = (ms) => (ms >= 60000 ? `${Math.round(ms / 60000)} دقیقه` : `${Math.round(ms / 1000)} ثانیه`);

// ───────── ابزارها ─────────
const toEnDigits = (s = '') =>
  String(s).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));

export const normalizeMobile = (v) => {
  let d = toEnDigits(v).replace(/\D/g, '');
  if (d.startsWith('0098')) d = d.slice(4);
  else if (d.startsWith('98') && d.length > 10) d = d.slice(2);
  if (d.length === 10 && d.startsWith('9')) d = '0' + d;
  return d;
};
const mobileKey = (v) => normalizeMobile(v).slice(-10);

export const parseTehranDate = (s) => {
  const m = String(s || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const [, y, mo, d, h, mi, se] = m;
  return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +(se || 0)) - TEHRAN_OFFSET_MS);
};

export const decodeSmsText = (raw) => {
  const s = String(raw ?? '').replace(/\+/g, ' ');
  try { return decodeURIComponent(s); } catch { return s; }
};

export const extractOtpCode = (text) => {
  const t = toEnDigits(String(text || '')).trim();
  const pure = t.match(/^\d{4,8}$/);
  if (!pure) return null;
  const len = cfg().codeLen;
  if (len && t.length !== len) return null;
  return pure[0];
};

export const parseInboxXml = (xml) => {
  const pick = (b, tag) => {
    // \s* برای پذیرش فاصلهٔ اختیاری قبل از >
    const m = b.match(new RegExp(`<${tag}\\s*>([\\s\\S]*?)</${tag}>`, 'i'));
    return m ? m[1].trim() : '';
  };
  const blocks = String(xml || '').match(/<msg[\s>][\s\S]*?<\/msg>/gi) || [];
  const messages = blocks
    .map((b) => ({
      unicid: pick(b, 'unicid'),
      from: normalizeMobile(pick(b, 'from')),
      rawDate: pick(b, 'date'),
      receivedAt: parseTehranDate(pick(b, 'date')),
      text: decodeSmsText(pick(b, 'text')),
    }))
    .filter((m) => m.unicid && m.receivedAt);

  if (messages.length === 0 && blocks.length > 0) {
    console.warn('🔐[OTP] ⚠ XML بلاک داشت ولی هیچ پیامی parse نشد — احتمالاً مشکل در تگ‌ها');
    console.warn('   نمونه بلاک:', blocks[0].slice(0, 300));
  }

  return messages;
};

// ───────── دریافت از پنل ─────────
const fetchFromUrl = async (c) => {
  const tehranToday = new Date(Date.now() + TEHRAN_OFFSET_MS).toISOString().slice(0, 10);
  const qs = new URLSearchParams({ username: c.panelUser, password: c.panelPass, from: c.panelLine });
  if (c.dateMode === 'today') { qs.set('dateFrom', tehranToday); qs.set('dateTo', tehranToday); }
  const url = `${c.panelUrl}?${qs}`;

  await trace({ stage: 'poll.request', message: `درخواست پنل (${c.dateMode})`, meta: { url: maskUrl(url), provider: 'url' } });
  const t0 = Date.now();
  const res = await axios.get(url, {
    timeout: 20000, responseType: 'text', transformResponse: [(d) => d], validateStatus: () => true,
  });
  const body = typeof res.data === 'string' ? res.data : String(res.data ?? '');
  const elapsed = Date.now() - t0;
  const looksXml = /<allmessage/i.test(body) || /<msg[\s>]/i.test(body);

  console.log(`🔐[OTP] RAW PANEL BODY (${elapsed}ms, ${body.length} bytes) ↓↓↓`);
  console.log(body.slice(0, 4000));
  console.log('🔐[OTP] RAW PANEL BODY ↑↑↑');

  await trace({
    stage: 'poll.response',
    level: res.status === 200 && looksXml ? 'info' : 'error',
    message: res.status === 200
      ? (looksXml ? `پاسخ XML در ${elapsed}ms` : `پاسخ غیر XML در ${elapsed}ms — کد پنل: ${body.trim().slice(0, 20)}`)
      : `HTTP ${res.status} در ${elapsed}ms`,
    meta: { status: res.status, bytes: body.length, looksXml, elapsedMs: elapsed, body: body.slice(0, 4000) },
  });

  if (res.status !== 200) return { ok: false, reason: `http_${res.status}`, messages: [] };

  if (!looksXml) {
    const code = body.trim().slice(0, 20);
    await trace({
      stage: 'poll.panel_error_code', level: 'error',
      message: `پنل به‌جای لیست پیامک، کد «${code}» برگرداند؛ این پاسخ خطا/وضعیت است.`,
      meta: { panelCode: code, url: maskUrl(url) },
    });
    return { ok: false, reason: `panel_code_${code}`, messages: [] };
  }

  const messages = parseInboxXml(body);
  await trace({
    stage: 'poll.parsed', message: `${messages.length} پیامک از XML استخراج شد`,
    meta: {
      count: messages.length,
      items: messages.map((m) => ({ unicid: m.unicid, from: m.from, at: m.rawDate, code: extractOtpCode(m.text), text: m.text.slice(0, 80) })),
    },
  });

  return { ok: true, messages };
};

const fetchFromSoap = async (c) => {
  let soap;
  try { soap = (await import('soap')).default; }
  catch {
    await trace({ stage: 'poll.soap_missing', level: 'error', message: 'پکیج soap نصب نیست (npm i soap)' });
    return { ok: false, reason: 'soap_not_installed', messages: [] };
  }
  await trace({ stage: 'poll.request', message: 'درخواست پنل (SOAP)', meta: { wsdl: c.soapWsdl } });
  const t0 = Date.now();
  if (!soapClient) soapClient = await soap.createClientAsync(c.soapWsdl);
  const [res] = await soapClient.GetSmsReceivedAsync({ username: c.panelUser, password: c.panelPass });
  const raw = res?.GetSmsReceivedResult?.item ?? res?.GetSmsReceivedResult ?? [];
  const arr = Array.isArray(raw) ? raw : [raw];

  console.log('🔐[OTP] RAW SOAP RESULT ↓↓↓');
  console.log(JSON.stringify(arr, null, 2).slice(0, 4000));
  console.log('🔐[OTP] RAW SOAP RESULT ↑↑↑');

  const messages = arr.map((m, i) => {
    const from = normalizeMobile(m.phone ?? m.mobile ?? m.from ?? m.sender ?? '');
    const rawDate = String(m.date ?? m.datetime ?? m.receiveDate ?? '');
    return {
      unicid: String(m.unicid ?? m.id ?? `${rawDate}-${from}-${i}`),
      from, rawDate, receivedAt: parseTehranDate(rawDate),
      text: decodeSmsText(m.text ?? m.msg ?? m.body ?? ''),
    };
  }).filter((m) => m.from && m.receivedAt);

  await trace({
    stage: 'poll.response', level: 'info',
    message: `پاسخ SOAP در ${Date.now() - t0}ms — ${messages.length} پیامک`,
    meta: { count: messages.length, elapsedMs: Date.now() - t0 },
  });

  return { ok: true, messages };
};

export const fetchInbox = async () => {
  const c = cfg();
  if (!c.panelUser || !c.panelPass || !c.panelLine) {
    await trace({ stage: 'poll.config_missing', level: 'warn', message: 'تنظیمات پنل در .env ناقص است' });
    return { ok: false, reason: 'missing_config', messages: [] };
  }
  try {
    return provider() === 'soap' ? await fetchFromSoap(c) : await fetchFromUrl(c);
  } catch (error) {
    await trace({ stage: 'poll.failed', level: 'error', message: `خطای دریافت: ${error.message}`, meta: { code: error.code } });
    return { ok: false, reason: error.code || error.message, messages: [] };
  }
};

// ───────── ذخیرهٔ پیامک‌ها ─────────
export const ingestMessages = async (messages, prov) => {
  let added = 0;
  const stored = [];
  for (const m of messages) {
    const code = extractOtpCode(m.text);
    const r = await OtpInboxModel.updateOne(
      { unicid: m.unicid },
      {
        $setOnInsert: {
          unicid: m.unicid, provider: prov, from: m.from, fromKey: mobileKey(m.from),
          rawDate: m.rawDate, receivedAt: m.receivedAt, text: m.text, code,
          status: code ? 'stored' : 'ignored', attempted: false,
        },
      },
      { upsert: true }
    ).catch(() => null);
    if (r?.upsertedCount) { added++; stored.push({ unicid: m.unicid, from: m.from, code }); }
  }
  await trace({
    stage: 'ingest.done', level: added ? 'success' : 'info',
    message: `${added} پیامک جدید ذخیره شد (${messages.length} دریافتی)`,
    meta: { added, received: messages.length, stored },
  });
  return added;
};

// ───────── راننده‌های در انتظار ─────────
const getAwaitingDrivers = async () => {
  const rows = await DriverModel.find({ botStatus: 'awaiting_otp' })
    .select(`_id userId nationalCode isActive documentId otpRequestedAt otpExpiresAt otpSubmittedDocId otpAutoDocId otpVerifiedAt lockReason lockedUntil ${OTP_FIELDS} barnameData.driverMobile barnameData.driverFirstName barnameData.driverLastName`)
    .lean();
  if (!rows.length) return [];

  const usable = [];
  for (const d of rows) {
    const problems = [];
    if (!d.documentId) problems.push('no_documentId');
    if (!d.otpRequestedAt) problems.push('no_otpRequestedAt');
    if (!d.otpExpiresAt) problems.push('no_otpExpiresAt');
    if (d.otpExpiresAt && new Date(d.otpExpiresAt) <= new Date()) problems.push('window_expired');
    if (problems.length) {
      await trace({ stage: 'awaiting.skip', level: 'warn', driverId: d._id, documentId: d.documentId, message: `رد شد: ${problems.join(',')}`, meta: { problems } });
    } else usable.push(d);
  }

  await trace({
    stage: 'awaiting.list', message: `${usable.length} راننده آماده (${rows.length} کل)`,
    meta: {
      list: usable.map((d) => ({
        id: String(d._id), mobile: d.barnameData?.driverMobile, doc: d.documentId,
        exp: d.otpExpiresAt, secondsLeft: Math.max(0, Math.round((new Date(d.otpExpiresAt) - Date.now()) / 1000)),
      })),
    },
  });
  return usable;
};

const recoverStaleVerifying = async () => {
  const r = await DriverModel.updateMany(
    { botStatus: 'verifying', updatedAt: { $lt: new Date(Date.now() - STALE_VERIFY_MS) } },
    { $set: { botStatus: 'awaiting_otp', lastError: 'تأیید کد ناتمام ماند؛ دوباره تلاش کنید.' } }
  );
  if (r.modifiedCount) await trace({ stage: 'verify.recovered', level: 'warn', message: `${r.modifiedCount} راننده از حالت verifying خارج شد` });
};

// ───────── اعتبارسنجی ─────────
export const verifyDriverOtp = async ({ driverId, code, source = 'manual', unicid = null, actor = null, force = false }) => {
  const key = String(driverId);
  await trace({ stage: 'verify.start', driverId, message: `شروع (${source})`, meta: { source, unicid, code, force } });

  if (inFlight.has(key)) {
    await trace({ stage: 'verify.skip.inflight', level: 'warn', driverId, message: 'تأیید قبلی در جریان است' });
    return { success: false, message: 'اعتبارسنجی این راننده در جریان است؛ کمی صبر کنید.' };
  }
  inFlight.add(key);

  try {
    const driver = await DriverModel.findById(driverId);
    if (!driver) return { success: false, message: 'راننده یافت نشد.' };

    const alreadyVerified = Boolean(driver.otpVerifiedAt) || driver.botStatus === 'success';
    const windowOpen = Boolean(driver.otpExpiresAt && new Date(driver.otpExpiresAt) > new Date());
    const siteBlocked = ['otp_wrong_twice', 'site_blocked'].includes(driver.lockReason) && driver.lockedUntil && new Date(driver.lockedUntil) > new Date();
    const alreadySubmitted = driver.otpSubmittedDocId && String(driver.otpSubmittedDocId) === String(driver.documentId);

    await trace({
      stage: 'verify.guards', driverId, documentId: driver.documentId, message: 'گاردها',
      meta: {
        nationalCode: driver.nationalCode, alreadyVerified, windowOpen, siteBlocked, alreadySubmitted,
        isActive: driver.isActive !== false, botStatus: driver.botStatus, otpExpiresAt: driver.otpExpiresAt,
      },
    });

    if (alreadyVerified) return { success: false, message: 'این بارنامه قبلاً ثبت نهایی شده است.' };
    if (!driver.documentId) return { success: false, message: 'شناسه سند موجود نیست؛ ثبت اولیه باید دوباره انجام شود.' };
    if (!windowOpen) return { success: false, message: 'مهلت ۵ دقیقه‌ای کد تمام شده است.' };
    if (siteBlocked) {
      const mins = Math.ceil((new Date(driver.lockedUntil) - Date.now()) / 60000);
      return { success: false, message: `حساب در سامانه مسدود است (${mins >= 60 ? Math.ceil(mins / 60) + ' ساعت' : mins + ' دقیقه'} باقی‌مانده).` };
    }
    if (source === 'auto' && driver.isActive === false) return { success: false, message: 'راننده غیرفعال است؛ فقط ورود دستی مجاز است.' };
    if (source === 'auto' && alreadySubmitted) return { success: false, message: 'برای این سند قبلاً کد ارسال شده است.' };
    if (source === 'manual' && alreadySubmitted && !force) {
      return { success: false, needForce: true, message: 'برای این سند یک بار کد ارسال شده است. ارسال دوبارهٔ کد اشتباه می‌تواند حساب را مسدود کند. در صورت اطمینان، تأیید کنید.' };
    }

    // ─── پیش‌بررسی نشست: بدون کوکی هرگز به سامانه درخواست نمی‌زنیم ───
    let rec = null;
    try { rec = await getUserRecord(driver.nationalCode); } catch { /* ignore */ }
    const cookieCount = rec?.sessionCookies ? String(rec.sessionCookies).split('; ').filter(Boolean).length : 0;

    await trace({
      stage: 'verify.session', level: rec && cookieCount > 0 ? 'info' : 'error',
      driverId, documentId: driver.documentId,
      message: rec ? (cookieCount > 0 ? `نشست سالم (${cookieCount} کوکی)` : 'کوکی نشست خالی است') : 'رکورد نشست در Redis نیست',
      meta: rec ? {
        status: rec.status, docMatch: String(rec.documentId) === String(driver.documentId),
        hasCookies: cookieCount > 0, cookieCount, hasCsrf: Boolean(rec.formCsrfToken),
        otpSentAt: rec.otpSentAt,
        ageSeconds: rec.otpSentAt ? Math.round((Date.now() - Number(rec.otpSentAt)) / 1000) : null,
      } : {},
    });

    if (!rec || cookieCount === 0) {
      await trace({
        stage: 'verify.abort.no_session', level: 'error', driverId, documentId: driver.documentId,
        message: 'ارسال متوقف شد: کوکی نشست موجود نیست (علت خطای ۴۰۰). ثبت اولیه باید دوباره انجام شود.',
      });
      return {
        success: false, stage: 'session_missing',
        message: 'کوکی نشست ذخیره نشده است؛ ارسال کد ممکن نیست. ثبت اولیه باید دوباره انجام شود.',
      };
    }

    const lockSet = { otpSubmittedDocId: String(driver.documentId), botStatus: 'verifying', otpSource: source, lastError: null };
    if (source === 'auto') lockSet.otpAutoDocId = String(driver.documentId);
    await DriverModel.findByIdAndUpdate(driverId, { $set: lockSet });

    await trace({ stage: 'verify.bot_call', driverId, documentId: driver.documentId, message: `فراخوانی ربات با کد ${code}`, meta: { nationalCode: driver.nationalCode, cookieCount } });
    const t0 = Date.now();
    const result = await verifyOtp({ nationalCode: driver.nationalCode, mobile: driver.barnameData?.driverMobile, code });
    const elapsed = Date.now() - t0;

    await trace({
      stage: 'verify.bot_result', level: result?.success ? 'success' : 'warn', driverId, documentId: driver.documentId,
      message: result?.success ? `ربات موفق (${elapsed}ms)` : `ربات ناموفق [${result?.error?.stage}] (${elapsed}ms)`,
      meta: {
        elapsedMs: elapsed, stage: result?.error?.stage || 'success',
        botMessage: result?.success ? result.message : result?.error?.message,
        serverResponse: result?.error?.serverResponse ?? null, trackingCode: result?.data?.trackingCode ?? null,
      },
    });

    const patch = mapVerifyResultToPatch(result, source);
    await DriverModel.findByIdAndUpdate(driverId, { $set: patch, $inc: { otpAttempts: 1 } });
    await trace({ stage: 'verify.patch', driverId, documentId: driver.documentId, message: `وضعیت جدید: ${patch.botStatus}`, meta: patch });

    if (['otp_wrong', 'otp_wrong_blocked'].includes(result?.error?.stage)) {
      await bumpOtpWrong(driverId).catch(() => {});
      await trace({ stage: 'verify.wrong_counted', level: 'warn', driverId, message: 'شمارندهٔ کد اشتباه افزایش یافت؛ ارسال خودکار امروز متوقف شد' });
    }

    const name = `${driver.barnameData?.driverFirstName ?? ''} ${driver.barnameData?.driverLastName ?? ''}`.trim() || driver.nationalCode;

    if (result?.success) {
      // ریست شمارنده کد اشتباه
      await resetOtpWrong(driverId).catch(() => {});
      
      // افزایش شمارنده ارسال روزانه فقط بعد از ثبت نهایی
      await incrementDailySend(driverId).catch(() => {});
      
      await trace({
        stage: 'verify.success', level: 'success', driverId, documentId: driver.documentId,
        message: `«${name}» نهایی شد — کد رهگیری: ${result.data?.trackingCode || 'ندارد'}`, meta: { source, unicid },
      });
      return { success: true, message: result.message || 'بارنامه ثبت نهایی شد.', trackingCode: result.data?.trackingCode || null, driver: patch };
    }


    const err = result?.error ?? {};
    const sysMsg = serverMessageOf(err);
    await trace({
      stage: 'verify.failed', level: 'error', driverId, documentId: driver.documentId,
      message: `«${name}» ناموفق [${err.stage}] — سامانه: ${sysMsg || err.message}`,
      meta: { source, unicid, stage: err.stage, serverMessage: sysMsg, deactivated: patch.isActive === false, botError: err },
    });

    return { success: false, message: err.message || 'اعتبارسنجی ناموفق بود.', stage: err.stage, serverMessage: sysMsg, deactivated: patch.isActive === false, driver: patch };
  } catch (error) {
    await trace({ stage: 'verify.exception', level: 'error', driverId, message: error.message, meta: { stack: error.stack?.slice(0, 400) } });
    await DriverModel.findByIdAndUpdate(driverId, { $set: { botStatus: 'awaiting_otp', lastError: error.message } }).catch(() => {});
    return { success: false, message: error.message };
  } finally {
    inFlight.delete(key);
  }
};

// ───────── تطبیق ─────────
const matchForDriver = async (d, mobileCounts) => {
  const driverId = String(d._id);
  const name = `${d.barnameData?.driverFirstName ?? ''} ${d.barnameData?.driverLastName ?? ''}`.trim();
  const key = mobileKey(d.barnameData?.driverMobile);
  const counters = otpCounters(d);

  const skip = async (stage, message, meta = {}) => {
    await trace({ stage, level: 'warn', driverId, documentId: d.documentId, message, meta: { name, ...meta } });
    return { matched: 0, verified: 0 };
  };

  if (!key || key.length !== 10) return skip('match.skip.mobile', `شماره نامعتبر: ${d.barnameData?.driverMobile}`);
  if ((mobileCounts.get(key) || 0) > 1) return skip('match.skip.duplicate_mobile', 'شماره بین چند راننده مشترک است — فقط دستی', { mobile: key });
  if (d.otpSubmittedDocId && String(d.otpSubmittedDocId) === String(d.documentId)) return skip('match.skip.submitted', 'برای این سند قبلاً کد ارسال شده');
  if (counters.wrong >= 1) return skip('match.skip.wrong_today', 'امروز کد اشتباه داشته — فقط دستی', { counters });

  const siteBlocked = ['otp_wrong_twice', 'site_blocked'].includes(d.lockReason) && d.lockedUntil && new Date(d.lockedUntil) > new Date();
  if (siteBlocked) return skip('match.skip.site_blocked', 'سامانه حساب را مسدود کرده است', { lockedUntil: d.lockedUntil });

  const from = new Date(new Date(d.otpRequestedAt).getTime() - cfg().preToleranceMs);
  const to = new Date(d.otpExpiresAt);

  const candidates = await OtpInboxModel.find({
    fromKey: key, attempted: false, code: { $ne: null },
    receivedAt: { $gte: from, $lte: to },
  }).sort({ receivedAt: -1 }).lean();

  await trace({
    stage: 'match.scope', driverId, documentId: d.documentId, message: `بررسی ${name}`,
    meta: {
      mobile: key, windowFrom: from.toISOString(), windowTo: to.toISOString(), candidates: candidates.length,
      candidatesDetail: candidates.map((c) => ({ unicid: c.unicid, code: c.code, at: c.receivedAt, text: c.text.slice(0, 60) })),
    },
  });

  if (!candidates.length) {
    const near = await OtpInboxModel.find({ fromKey: key }).sort({ receivedAt: -1 }).limit(5).lean();
    await trace({
      stage: 'match.none', driverId, documentId: d.documentId, message: 'کد واجد شرایطی در بازه نیست',
      meta: { nearby: near.map((m) => ({ at: m.receivedAt, code: m.code, attempted: m.attempted, status: m.status, text: m.text.slice(0, 60) })) },
    });
    return { matched: 0, verified: 0 };
  }

  if (candidates.length > 1) {
    return skip('match.skip.ambiguous', `${candidates.length} کد مختلف در بازه — فقط دستی`, {
      codes: candidates.map((c) => ({ unicid: c.unicid, code: c.code, at: c.receivedAt })),
    });
  }

  const chosen = candidates[0];
  await OtpInboxModel.updateOne({ _id: chosen._id }, {
    $set: {
      attempted: true, attemptedAt: new Date(), driverId: d._id,
      nationalCode: d.nationalCode, documentId: d.documentId, status: 'matched',
    },
  });
  await DriverModel.findByIdAndUpdate(driverId, { $set: { otpDetectedCode: chosen.code, otpDetectedAt: new Date() } });

  await trace({
    stage: 'match.found', level: 'success', driverId, documentId: d.documentId,
    message: `کد ${chosen.code} از پیامک ${chosen.unicid} — ارسال خودکار آغاز شد`,
    meta: { at: chosen.receivedAt, text: chosen.text },
  });

  const out = await verifyDriverOtp({ driverId, code: chosen.code, source: 'auto', unicid: chosen.unicid });
  await OtpInboxModel.updateOne({ _id: chosen._id }, { $set: { status: out.success ? 'verified' : 'failed', message: out.message || '' } });
  return { matched: 1, verified: out.success ? 1 : 0 };
};

// ───────── چرخه ─────────
export const otpTick = async () => {
  tickCount += 1;
  lastTickAt = Date.now();
  if (ticking) return { skipped: 'busy' };
  ticking = true;
  try {
    await recoverStaleVerifying();
    const awaiting = await getAwaitingDrivers();

    if (!awaiting.length) {
      await trace({ stage: 'watcher.idle', message: 'راننده‌ای در انتظار کد نیست؛ درخواستی به پنل زده نشد', meta: { tick: tickCount } });
      return { skipped: 'no_awaiting' };
    }
    if (!isAutoFetch()) {
      await trace({ stage: 'poll.auto_off', level: 'warn', message: `دریافت خودکار خاموش است (${awaiting.length} در انتظار)` });
      return { skipped: 'auto_off', awaiting: awaiting.length };
    }

    await trace({
      stage: 'poll.tick', message: `چرخه ${tickCount} — ${awaiting.length} راننده`,
      meta: { tick: tickCount, provider: provider(), intervalSeconds: cfg().pollMs / 1000 },
    });

    const inbox = await fetchInbox();
    if (inbox.ok) await ingestMessages(inbox.messages, provider());
    else await trace({ stage: 'poll.ingest_skipped', level: 'warn', message: `دریافت ناموفق: ${inbox.reason} — از پیامک‌های ذخیره‌شده استفاده می‌شود` });

    const mobileCounts = new Map();
    awaiting.forEach((d) => {
      const k = mobileKey(d.barnameData?.driverMobile);
      if (k) mobileCounts.set(k, (mobileCounts.get(k) || 0) + 1);
    });

    let matched = 0, verified = 0;
    for (const d of awaiting) {
      const r = await matchForDriver(d, mobileCounts);
      matched += r.matched; verified += r.verified;
    }

    await trace({
      stage: 'poll.done', level: verified ? 'success' : 'info',
      message: `چرخه ${tickCount}: ${matched} تطبیق، ${verified} تأیید — بررسی بعدی تا ${humanInterval(cfg().pollMs)}`,
      meta: { tick: tickCount, matched, verified, nextRunAt: new Date(Date.now() + cfg().pollMs).toISOString() },
    });
    return { awaiting: awaiting.length, matched, verified };
  } finally { ticking = false; }
};

export const requestImmediateTick = (reason = 'manual') => {
  if (immediateTimer) return;
  const delay = cfg().immediateDelayMs;
  immediateTimer = setTimeout(() => {
    immediateTimer = null;
    trace({ stage: 'poll.immediate', message: `بررسی فوری پنل (${reason})` })
      .then(() => otpTick())
      .catch((e) => trace({ stage: 'poll.immediate_error', level: 'error', message: e.message }));
  }, delay);
  trace({ stage: 'poll.immediate_scheduled', message: `بررسی فوری تا ${delay}ms دیگر برنامه‌ریزی شد (${reason})` });
};

// ───────── واچر و تنظیمات ─────────
export const startOtpWatcher = () => {
  if (watcherTimer) return;
  const ms = cfg().pollMs;
  watcherTimer = setInterval(() => {
    otpTick().catch((e) => trace({ stage: 'watcher.error', level: 'error', message: e.message }));
  }, ms);
  trace({ stage: 'watcher.started', message: `واچر هر ${humanInterval(ms)} پنل را بررسی می‌کند`, meta: getOtpSettings() });
};

export const stopOtpWatcher = () => {
  if (watcherTimer) { clearInterval(watcherTimer); watcherTimer = null; trace({ stage: 'watcher.stopped', message: 'واچر متوقف شد' }); }
  if (immediateTimer) { clearTimeout(immediateTimer); immediateTimer = null; }
};

export const getOtpSettings = () => {
  const c = cfg();
  return {
    autoFetch: isAutoFetch(), provider: provider(),
    pollSeconds: c.pollMs / 1000, codeLength: c.codeLen, preToleranceSeconds: c.preToleranceMs / 1000,
    dateMode: c.dateMode, panelConfigured: Boolean(c.panelUser && c.panelPass && c.panelLine),
    panelLine: c.panelLine, watcherRunning: Boolean(watcherTimer), tickCount,
    lastTickAt: lastTickAt ? new Date(lastTickAt).toISOString() : null,
    nextRunAt: watcherTimer ? new Date((lastTickAt || Date.now()) + c.pollMs).toISOString() : null,
  };
};

export const setOtpSettings = ({ autoFetch, provider: p }) => {
  if (typeof autoFetch === 'boolean') autoOverride = autoFetch;
  if (p) providerOverride = p;
  trace({ stage: 'settings.changed', message: 'تنظیمات تغییر کرد', meta: getOtpSettings() });
  return getOtpSettings();
};

export const setOtpAutoFetch = (v) => setOtpSettings({ autoFetch: v }).autoFetch;

export const getRecentInbox = async (limit = 40) =>
  await OtpInboxModel.find({}).sort({ receivedAt: -1 }).limit(limit).lean();

export const driverCandidates = async (driver) => {
  const key = mobileKey(driver.barnameData?.driverMobile);
  if (!key || !driver.otpRequestedAt || !driver.otpExpiresAt) return [];
  return await OtpInboxModel.find({
    fromKey: key,
    receivedAt: { $gte: new Date(new Date(driver.otpRequestedAt).getTime() - cfg().preToleranceMs), $lte: new Date(driver.otpExpiresAt) },
  }).sort({ receivedAt: -1 }).lean();
};

export const driverSession = async (nationalCode) => {
  let record = null, quota = null;
  try { record = await getUserRecord(nationalCode); } catch (e) { record = { error: e.message }; }
  try { quota = await getQuota(nationalCode); } catch (e) { quota = { error: e.message }; }
  const cookieCount = record?.sessionCookies ? String(record.sessionCookies).split('; ').filter(Boolean).length : 0;
  return {
    record: record ? {
      status: record.status, documentId: record.documentId, otpSentAt: record.otpSentAt,
      hasCookies: cookieCount > 0, cookieCount, hasCsrf: Boolean(record.formCsrfToken), error: record.error || null,
    } : null,
    quota,
  };
};