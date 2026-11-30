import { readdirSync, readFileSync, writeFileSync, existsSync } from 'fs';
import { join } from 'path';
import { segmentCharacters } from './charSegmenter.js';
import {
  getGlyphVector,
  loadTemplates,
  saveTemplates,
} from './templateMatcher.js';
import { TEMPLATES_FILE, CAPTCHA_ROOT, resolveInCaptchaRoot } from './paths.js';

const MAX_PER_LABEL = 25;

function parseLabel(filename) {
  const match = filename.match(/^(\d)([+-])(\d)\.png$/i);
  if (!match) return null;
  return { d1: match[1], op: match[2], d2: match[3] };
}

export async function trainFromSamples(samplesDir) {
  const dir = samplesDir
    ? resolveInCaptchaRoot(samplesDir)
    : join(CAPTCHA_ROOT, 'samples');

  if (!existsSync(dir)) {
    console.log(`❌ پوشه یافت نشد: ${dir}`);
    return;
  }

  const files = readdirSync(dir).filter(f => /\.png$/i.test(f));
  console.log(`📚 ${files.length} نمونه پیدا شد`);

  const templates = loadTemplates() || {};
  let processed = 0;
  let skipped = 0;

  for (const file of files) {
    const label = parseLabel(file);

    if (!label) {
      console.log(`❌ نام نامعتبر: ${file} (فرمت: 3+5.png)`);
      skipped++;
      continue;
    }

    const buffer = readFileSync(join(dir, file));
    const segments = await segmentCharacters(buffer);

    if (segments.length !== 3) {
      console.log(`❌ تقطیع ناموفق: ${file}`);
      skipped++;
      continue;
    }

    const vectors = [];
    for (const seg of segments) {
      vectors.push(await getGlyphVector(seg));
    }

    if (vectors.some(v => v === null)) {
      console.log(`❌ گلیف خالی: ${file}`);
      skipped++;
      continue;
    }

    const mapping = [
      [label.d1, vectors[0]],
      [label.op, vectors[1]],
      [label.d2, vectors[2]],
    ];

    for (const [key, vec] of mapping) {
      if (!templates[key]) templates[key] = [];
      templates[key].push(vec);
      if (templates[key].length > MAX_PER_LABEL) templates[key].shift();
    }

    console.log(`✅ ${file} → ${label.d1} ${label.op} ${label.d2}`);
    processed++;
  }

  saveTemplates(templates);
  writeFileSync(TEMPLATES_FILE, JSON.stringify(templates));

  console.log(`\n🏁 آموزش کامل شد | موفق: ${processed} | رد: ${skipped}`);
  console.log('   برچسب‌ها:', Object.keys(templates).map(k => `${k}:${templates[k].length}`).join(' '));
}