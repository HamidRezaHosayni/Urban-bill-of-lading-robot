import sharp from 'sharp';

async function toBinary(buffer) {
  const { data, info } = await sharp(buffer)
    .flatten({ background: '#ffffff' })
    .grayscale()
    .threshold(140)
    .raw()
    .toBuffer({ resolveWithObject: true });

  return { data, width: info.width, height: info.height };
}

function contentBounds(data, width, height) {
  const colDark = new Array(width).fill(0);
  const rowDark = new Array(height).fill(0);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width + x] < 128) {
        colDark[x]++;
        rowDark[y]++;
      }
    }
  }

  const maxCol = Math.max(...colDark, 1);
  const maxRow = Math.max(...rowDark, 1);

  let left = 0;
  while (left < width && colDark[left] < maxCol * 0.04) left++;
  let right = width - 1;
  while (right >= 0 && colDark[right] < maxCol * 0.04) right--;
  let top = 0;
  while (top < height && rowDark[top] < maxRow * 0.04) top++;
  let bottom = height - 1;
  while (bottom >= 0 && rowDark[bottom] < maxRow * 0.04) bottom--;

  return { left, top, right, bottom };
}

function findValleys(columns, valleyThreshold) {
  const valleys = [];
  let inValley = false;
  let start = 0;

  for (let x = 0; x < columns.length; x++) {
    const isValley = columns[x] <= valleyThreshold;

    if (isValley && !inValley) {
      inValley = true;
      start = x;
    } else if (!isValley && inValley) {
      inValley = false;
      valleys.push({ start, end: x - 1, center: (start + x - 1) / 2 });
    }
  }

  if (inValley) {
    valleys.push({
      start,
      end: columns.length - 1,
      center: (start + columns.length - 1) / 2,
    });
  }

  return valleys;
}

function splitByMinEnergy(columns, cw) {
  const minCut = Math.floor(cw * 0.2);
  const maxCut = Math.floor(cw * 0.8);

  let best = null;

  for (let a = minCut; a < maxCut; a++) {
    for (let b = a + Math.floor(cw * 0.15); b <= maxCut; b++) {
      const energy = columns[a] + columns[b];
      if (!best || energy < best.energy) best = { a, b, energy };
    }
  }

  if (!best) {
    const t = Math.floor(cw / 3);
    return [
      { x: 0, width: t },
      { x: t, width: t },
      { x: t * 2, width: cw - t * 2 },
    ];
  }

  return [
    { x: 0, width: best.a },
    { x: best.a, width: best.b - best.a },
    { x: best.b, width: cw - best.b },
  ];
}

// ✅ هیچ گزینه‌ی ذخیره‌ای وجود ندارد — همه‌چیز در RAM
export async function segmentCharacters(buffer) {
  const meta = await sharp(buffer).metadata();
  const scale = meta.width < 600 ? Math.max(1, Math.round(600 / meta.width)) : 1;

  const norm = await sharp(buffer)
    .flatten({ background: '#ffffff' })
    .grayscale()
    .threshold(140)
    .resize({
      width: meta.width * scale,
      height: meta.height * scale,
      kernel: 'nearest',
    })
    .png()
    .toBuffer();

  const { data, width, height } = await toBinary(norm);
  const { left, top, right, bottom } = contentBounds(data, width, height);

  if (right - left < 40 || bottom - top < 20) return [];

  const cropped = await sharp(norm)
    .extract({
      left,
      top,
      width: right - left + 1,
      height: bottom - top + 1,
    })
    .png()
    .toBuffer();

  const { data: cData, width: cw, height: ch } = await toBinary(cropped);

  const columns = new Array(cw).fill(0);
  for (let x = 0; x < cw; x++) {
    for (let y = 0; y < ch; y++) {
      if (cData[y * cw + x] < 128) columns[x]++;
    }
  }

  const maxCol = Math.max(...columns, 1);
  const valleyThreshold = maxCol * 0.15;

  const allValleys = findValleys(columns, valleyThreshold);
  const innerValleys = allValleys.filter(
    v => v.start > cw * 0.08 && v.end < cw * 0.92
  );

  let chars;

  if (innerValleys.length === 2) {
    const [v1, v2] = innerValleys;
    chars = [
      { x: 0, width: v1.start },
      { x: v1.end + 1, width: v2.start - v1.end - 1 },
      { x: v2.end + 1, width: cw - v2.end - 1 },
    ];
  } else if (innerValleys.length > 2) {
    const t1 = cw / 3;
    const t2 = (2 * cw) / 3;

    const sorted = [...innerValleys].sort(
      (a, b) => Math.abs(a.center - t1) - Math.abs(b.center - t1)
    );
    const first = sorted[0];
    const rest = sorted.filter(v => v !== first);
    rest.sort((a, b) => Math.abs(a.center - t2) - Math.abs(b.center - t2));
    const second = rest[0];

    const ordered = [first, second].sort((a, b) => a.center - b.center);

    chars = [
      { x: 0, width: ordered[0].start },
      { x: ordered[0].end + 1, width: ordered[1].start - ordered[0].end - 1 },
      { x: ordered[1].end + 1, width: cw - ordered[1].end - 1 },
    ];
  } else {
    chars = splitByMinEnergy(columns, cw);
  }

  chars = chars.filter(c => c.width >= cw / 25);

  if (chars.length !== 3) return [];

  const charImages = [];

  for (const c of chars) {
    const pad = 8;
    const l = Math.max(0, c.x - pad);
    const r = Math.min(cw, c.x + c.width + pad);

    const charBuf = await sharp(cropped)
      .extract({ left: l, top: 0, width: r - l, height: ch })
      .png()
      .toBuffer();

    charImages.push(charBuf);
  }

  return charImages;
}