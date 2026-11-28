import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';
import sharp from 'sharp';

const SAMPLES_DIR = join(process.cwd(), 'samples');
const BACKUP_DIR = join(process.cwd(), 'samples-backup');

// ✅ رنگ غالب گوشه‌ها = رنگ پس‌زمینه (سیاه یا سفید)
function getBackgroundColor(data, width, height) {
  const corners = [
    [0, 0], [width - 1, 0], [0, height - 1], [width - 1, height - 1],
  ];

  let sum = 0;
  for (const [x, y] of corners) {
    sum += data[y * width + x];
  }

  return sum / 4; // میانگین روشنایی گوشه‌ها
}

// ✅ پیدا کردن BBox محتوا بر اساس فاصله از رنگ پس‌زمینه
function findContentBounds(data, width, height, bgLevel) {
  const THRESHOLD = 40; // فاصله از پس‌زمینه تا "محتوا" حساب شود

  let minX = width, minY = height, maxX = -1, maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const diff = Math.abs(data[y * width + x] - bgLevel);
      if (diff > THRESHOLD) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return null;

  return { minX, minY, maxX, maxY };
}

async function cleanImage(filePath) {
  const buffer = readFileSync(filePath);

  // تبدیل به grayscale خام برای تحلیل
  const { data, info } = await sharp(buffer)
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height } = info;

  const bgLevel = getBackgroundColor(data, width, height);
  const bgName = bgLevel < 128 ? 'سیاه' : 'سفید';

  const bounds = findContentBounds(data, width, height, bgLevel);

  if (!bounds) {
    console.log(`  ⚠️ ${filePath.split('/').pop()} — محتوایی پیدا نشد`);
    return false;
  }

  const { minX, minY, maxX, maxY } = bounds;
  const contentWidth = maxX - minX + 1;
  const contentHeight = maxY - minY + 1;

  // ✅ برش محتوا + حاشیه سفید یکدست ۱۵ پیکسلی
  const PADDING = 15;

  const cleaned = await sharp(buffer)
    .grayscale()
    .extract({
      left: minX,
      top: minY,
      width: contentWidth,
      height: contentHeight,
    })
    .extend({
      top: PADDING,
      bottom: PADDING,
      left: PADDING,
      right: PADDING,
      background: '#ffffff',
    })
    .png()
    .toBuffer();

  writeFileSync(filePath, cleaned);

  console.log(
    `  ✅ ${filePath.split('/').pop()} | پس‌زمینه: ${bgName} | ` +
    `حاشیه حذف شد: چپ=${minX} راست=${width - 1 - maxX} ` +
    `بالا=${minY} پایین=${height - 1 - maxY} | ` +
    `ابعاد جدید: ${contentWidth + PADDING * 2}×${contentHeight + PADDING * 2}`
  );

  return true;
}

async function main() {
  const files = readdirSync(SAMPLES_DIR).filter(f => /\.png$/i.test(f));

  if (files.length === 0) {
    console.log('❌ هیچ فایلی در samples/ پیدا نشد');
    return;
  }

  // ✅ پشتیبان‌گیری قبل از بازنویسی
  mkdirSync(BACKUP_DIR, { recursive: true });
  let backupCount = 0;

  for (const file of files) {
    const src = join(SAMPLES_DIR, file);
    const dst = join(BACKUP_DIR, file);
    try {
      writeFileSync(dst, readFileSync(src));
      backupCount++;
    } catch {}
  }

  console.log(`\n🧹 شروع پاک‌سازی حاشیه‌ها (${files.length} فایل)...`);
  console.log(`💾 ${backupCount} نسخه پشتیبان در samples-backup/ ذخیره شد\n`);

  let success = 0;
  let failed = 0;

  for (const file of files) {
    const ok = await cleanImage(join(SAMPLES_DIR, file));
    ok ? success++ : failed++;
  }

  console.log(`\n🏁 پاک‌سازی کامل شد ✓`);
  console.log(`   موفق: ${success} | ناموفق: ${failed}`);
  console.log(`   اگر نتیجه بد بود، نسخه‌های اصلی در samples-backup/ هستند\n`);
}

await main();