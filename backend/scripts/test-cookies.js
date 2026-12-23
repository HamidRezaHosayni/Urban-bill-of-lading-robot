import 'dotenv/config';
import { createHttpClient, httpGet, httpPost } from './modules/barname-bot/http-client.js';
import { solveCaptcha } from './modules/barname-bot/captcha-handler.js';
import { connectRedis, saveUserRecord, getUserRecord, deleteUserRecord } from './modules/barname-bot/redis-manager.js';
import { URLS, TIMINGS, CAPTCHA_TYPE, BASE_URL } from './modules/barname-bot/constants.js';
import { extractFromHtml, extractCaptchaImageUrl, humanDelay } from './modules/barname-bot/utils.js';

// ═══════════ خواندن credentials ═══════════
const nationalCode = process.argv[2] || process.env.TEST_NATIONAL_CODE;
const password = process.argv[3] || process.env.TEST_PASSWORD;

if (!nationalCode || !password) {
  console.error('❌ استفاده: node test-cookies.js <کدملی> <رمزعبور>');
  console.error('   یا در .env: TEST_NATIONAL_CODE=... و TEST_PASSWORD=...');
  process.exit(1);
}

const H = (t) => console.log(`\n════════════════════════════════════════════════════════\n🔹 ${t}\n════════════════════════════════════════════════════════`);
const OK = (m) => console.log(`   ✅ ${m}`);
const BAD = (m) => console.log(`   ❌ ${m}`);
const INFO = (m) => console.log(`   ℹ️  ${m}`);

// ═══════════ dump کامل jar ═══════════
async function dumpJar(client, url, label) {
  const jar = client?.defaults?.jar;
  console.log(`\n   📦 jar [${label}]:`);

  if (!jar) {
    BAD('jar وجود ندارد — axios-cookiejar-support وصل نیست!');
    return { count: 0, string: '' };
  }

  console.log(`   ── متدهای jar: getAllCookies=${typeof jar.getAllCookies} getCookieStringSync=${typeof jar.getCookieStringSync} getCookies=${typeof jar.getCookies} setCookie=${typeof jar.setCookie}`);

  let all = [];
  const host = new URL(url).hostname;

  try {
    if (typeof jar.getAllCookies === 'function') {
      all = await jar.getAllCookies();
    } else if (typeof jar.getCookies === 'function') {
      all = await new Promise((res, rej) => jar.getCookies(url, (e, c) => (e ? rej(e) : res(c || []))));
    }
  } catch (e) {
    BAD(`خواندن jar خطا داد: ${e.message}`);
  }

  const matching = all.filter((c) => {
    const d = String(c.domain || '').replace(/^\./, '');
    return !d || host === d || host.endsWith(`.${d}`);
  });

  if (!all.length) {
    BAD('jar کاملاً خالی است — هیچ کوکی‌ای گرفته نشده');
    return { count: 0, string: '' };
  }

  console.log(`   تعداد کل کوکی‌ها: ${all.length} | منطبق با ${host}: ${matching.length}`);
  for (const c of all) {
    console.log(`      • ${c.key} = ${String(c.value).slice(0, 24)}${String(c.value).length > 24 ? '…' : ''}  @${c.domain}${c.secure ? ' [secure]' : ''}${c.httpOnly ? ' [httpOnly]' : ''}${c.path ? ` path=${c.path}` : ''}`);
  }

  const str = matching.map((c) => `${c.key}=${c.value}`).join('; ');
  console.log(`   🔗 رشته کوکی (${matching.length} مورد): ${str || '(خالی)'}`);

  // تست متد getCookieStringSync (نسخه اصلاح‌شده extractCookies)
  if (typeof jar.getCookieStringSync === 'function') {
    try {
      const sync = jar.getCookieStringSync(url);
      INFO(`getCookieStringSync → ${sync ? `${sync.split('; ').length} کوکی` : 'خالی'}`);
    } catch (e) {
      BAD(`getCookieStringSync خطا: ${e.message}`);
    }
  }

  return { count: matching.length, string: str };
}

// ═══════════ شروع ═══════════
(async () => {
  console.log('🍪 تست استخراج و ذخیره کوکی نشست — barname.utcms.ir');
  console.log(`   کد ملی: ${nationalCode}`);
  console.log('   ⚠️ این اسکریپت هیچ بارنامه‌ای ثبت نمی‌کند (فقط لاگین + صفحه فرم)');

  try { await connectRedis(); OK('اتصال Redis'); }
  catch (e) { BAD(`Redis: ${e.message}`); }

  // ─── مرحله ۰: بررسی ساختار client ───
  H('مرحله ۰ — بررسی ساختار http-client');
  const client = createHttpClient(false);
  console.log(`   defaults: ${Object.keys(client.defaults || {}).join(', ')}`);
  console.log(`   jar موجود است: ${Boolean(client.defaults?.jar)}`);
  if (!client.defaults?.jar) {
    BAD('مشکل بنیادی: createHttpClient jar نمی‌سازد. فایل http-client.js را بررسی کنید.');
    process.exit(1);
  }

  // ─── مرحله ۱: صفحه لاگین ───
  H('مرحله ۱ — GET صفحه لاگین');
  const lp = await httpGet(client, URLS.LOGIN_PAGE);
  console.log(`   status: ${lp.status}`);
  const loginHtml = typeof lp.data === 'string' ? lp.data : '';
  if (lp.status !== 200 || !loginHtml) {
    BAD('صفحه لاگین گرفته نشد — ادامه نمی‌دهیم.');
    process.exit(1);
  }
  const csrf1 = extractFromHtml(loginHtml, 'RequestVerificationToken');
  const capText = extractFromHtml(loginHtml, 'DNTCaptchaText');
  const capToken = extractFromHtml(loginHtml, 'DNTCaptchaToken');
  const capImg = extractCaptchaImageUrl(loginHtml);
  console.log(`   CSRF: ${csrf1 ? csrf1.slice(0, 16) + '…' : '❌ خالی'}`);
  console.log(`   CaptchaText: ${capText || '❌ خالی'} | CaptchaToken: ${capToken ? '✅' : '❌'} | CaptchaImg: ${capImg ? '✅' : '❌'}`);
  const r1 = await dumpJar(client, BASE_URL, 'پس از صفحه لاگین');

  // ─── مرحله ۲: POST لاگین ───
  H('مرحله ۲ — POST لاگین');
  if (!csrf1 || !capText || !capToken || !capImg) {
    BAD('توکن‌های صفحه لاگین ناقص است — نمی‌توان لاگین کرد.');
    process.exit(1);
  }
  let solved = '';
  try {
    solved = await solveCaptcha(capImg, 'login');
    OK(`کپچا حل شد: ${solved}`);
  } catch (e) {
    BAD(`حل کپچا شکست: ${e.message}`);
    process.exit(1);
  }
  await humanDelay(TIMINGS.REQUEST_DELAY_MS, TIMINGS.DELAY_JITTER_MS);

  const loginPayload = new URLSearchParams({
    NationalCode: nationalCode,
    Password: password,
    DNTCaptchaText: capText,
    DNTCaptchaInputText: solved,
    DNTCaptchaToken: capToken,
    RequestVerificationToken: csrf1,
    CapType: String(CAPTCHA_TYPE),
  });

  const lr = await httpPost(client, URLS.LOGIN_API, loginPayload.toString(), {
    RequestVerificationToken: csrf1, Referer: URLS.LOGIN_PAGE,
  });
  console.log(`   status: ${lr.status}`);
  const loginBody = typeof lr.data === 'string' ? lr.data.slice(0, 200) : JSON.stringify(lr.data).slice(0, 200);
  console.log(`   پاسخ: ${loginBody}`);

  if (typeof lr.data === 'object' && lr.data?.success === false) {
    BAD(`لاگین ناموفق: ${lr.data?.message || 'نامشخص'}`);
    process.exit(1);
  }

  const r2 = await dumpJar(client, BASE_URL, 'پس از لاگین');
  if (r2.count > r1.count) OK(`کوکی احراز هویت اضافه شد (+${r2.count - r1.count})`);
  else if (r2.count === r1.count) BAD('هیچ کوکی جدیدی بعد از لاگین اضافه نشد! (احتمالاً لاگین موفق نبوده)');

  // ─── مرحله ۳: صفحه فرم ───
  H('مرحله ۳ — GET صفحه فرم');
  const fp = await httpGet(client, URLS.FORM_PAGE);
  console.log(`   status: ${fp.status}`);
  const formHtml = typeof fp.data === 'string' ? fp.data : '';
  const csrf2 = extractFromHtml(formHtml, 'RequestVerificationToken');
  console.log(`   CSRF فرم: ${csrf2 ? csrf2.slice(0, 16) + '…' : '❌ خالی'}`);
  const r3 = await dumpJar(client, BASE_URL, 'پس از صفحه فرم');

  // ─── مرحله ۴: تست round-trip (شبیه‌سازی verifyOtp) ───
  H('مرحله ۴ — تست round-trip: ذخیره در Redis → بازیابی در client جدید');
  const cookieString = r3.string;
  if (!cookieString) {
    BAD('رشته کوکی خالی است — تست round-trip بی‌معنی است.');
  } else {
    const testKey = `__cookie_test__${nationalCode}`;
    try {
      await saveUserRecord(testKey, { nationalCode: testKey, sessionCookies: cookieString, formCsrfToken: csrf2 || '', status: 'pending_otp', otpSentAt: Date.now() });
      const back = await getUserRecord(testKey);
      if (!back) BAD('رکورد در Redis ذخیره نشد یا خوانده نشد!');
      else {
        OK(`رکورد در Redis: ${String(back.sessionCookies).split('; ').length} کوکی`);

        // ساخت client جدید و تزریق کوکی‌ها — دقیقاً مثل verifyOtp
        const fresh = createHttpClient(true);
        let setOk = 0, setFail = 0;
        for (const cookie of String(back.sessionCookies).split('; ')) {
          if (!cookie.trim()) continue;
          try { await fresh.defaults.jar.setCookie(cookie, BASE_URL); setOk++; }
          catch (e) { setFail++; BAD(`setCookie شکست [${cookie.slice(0, 30)}…]: ${e.message}`); }
        }
        console.log(`   تزریق: ${setOk} موفق، ${setFail} ناموفق`);
        const r4 = await dumpJar(fresh, BASE_URL, 'client جدید پس از تزریق');
        if (r4.count === r3.count) OK('✅ round-trip سالم — verifyOtp کوکی‌ها را درست می‌بیند');
        else BAD(`⚠️ تعداد کوکی تغییر کرد: ${r3.count} → ${r4.count} — مشکل در serialize/deserialize`);
      }
      await deleteUserRecord(testKey);
      INFO('رکورد تستی از Redis پاک شد');
    } catch (e) {
      BAD(`خطای Redis: ${e.message}`);
    }
  }

  // ─── جمع‌بندی ───
  H('جمع‌بندی');
  console.log(`   کوکی پس از صفحه لاگین : ${r1.count}`);
  console.log(`   کوکی پس از لاگین      : ${r2.count}`);
  console.log(`   کوکی پس از صفحه فرم   : ${r3.count}`);
  console.log(`   رشته کوکی نهایی       : ${cookieString ? `${cookieString.split('; ').length} مورد، ${cookieString.length} کاراکتر` : 'خالی'}`);

  if (r3.count > 0) {
    console.log('\n   🎉 کوکی‌ها درست استخراج می‌شوند. اگر در diagnose هنوز hasCookies:false است،');
    console.log('      یعنی registerInitial رشته را خالی ذخیره می‌کند — لاگ «Cookies» در کنسول را چک کنید.');
  } else {
    console.log('\n   🔴 کوکی‌ها استخراج نمی‌شوند. فایل http-client.js را برایم بفرستید.');
  }
  process.exit(0);
})().catch((e) => {
  console.error('\n💥 خطای غیرمنتظره:', e);
  process.exit(1);
});