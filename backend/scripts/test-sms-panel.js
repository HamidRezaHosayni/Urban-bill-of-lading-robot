import 'dotenv/config';
import axios from 'axios';

const U = process.env.SMS_PANEL_USERNAME;
const P = process.env.SMS_PANEL_PASSWORD;
const L = process.env.SMS_PANEL_NUMBER;
const BASE = 'http://www.tsms.ir/url/recived_sms_xml.php';
const TEHRAN = 3.5 * 3600 * 1000;
const today = () => new Date(Date.now() + TEHRAN).toISOString().slice(0, 10);

const count = (xml) => (String(xml).match(/<msg[\s>]/gi) || []).length;

console.log('📱 الان از گوشی راننده پیامک 123456 را به خط پنل بفرستید.');
console.log('   وب‌پنل tsms را ببندید. ۶۰ ثانیه polling می‌کنیم...\n');

for (let i = 0; i < 12; i++) {
  const variants = [
    ['بدون تاریخ', {}],
    ['تک‌روز امروز', { dateFrom: today(), dateTo: today() }],
  ];
  for (const [name, extra] of variants) {
    const qs = new URLSearchParams({ username: U, password: P, from: L, ...extra });
    const res = await axios.get(`${BASE}?${qs}`, {
      timeout: 15000, responseType: 'text', transformResponse: [(d) => d], validateStatus: () => true,
    });
    const n = count(res.data);
    console.log(`[${i}] ${name.padEnd(14)} → ${n} پیام`);
    if (n > 0) {
      console.log('   ✅ این حالت کار می‌کند:', name);
      console.log(res.data.slice(0, 400));
    }
  }
  await new Promise((r) => setTimeout(r, 5000));
}