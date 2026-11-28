import sharp from 'sharp';
import { readFileSync, existsSync } from 'fs';
import { join } from 'path';

const TEMPLATE_FILE = join(process.cwd(), 'templates.json');
const GLYPH_SIZE = 32;

let templatesCache = null;

export async function getGlyphVector(buffer) {
  const { data, info } = await sharp(buffer)
    .grayscale()
    .threshold(128)
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  let minX = width, minY = height, maxX = -1, maxY = -1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[y * width * channels + x * channels] < 128) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < 0) return null;

  const small = await sharp(buffer)
    .grayscale()
    .threshold(128)
    .extract({
      left: minX,
      top: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    })
    .resize({ width: GLYPH_SIZE, height: GLYPH_SIZE, fit: 'fill' })
    .raw()
    .toBuffer();

  return Array.from(small).map(v => (v < 128 ? 1 : 0));
}

function distance(a, b) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) diff++;
  }
  return diff / a.length;
}

export function loadTemplates() {
  if (templatesCache) return templatesCache;
  if (!existsSync(TEMPLATE_FILE)) return null;

  templatesCache = JSON.parse(readFileSync(TEMPLATE_FILE, 'utf8'));
  return templatesCache;
}

export function saveTemplates(templates) {
  templatesCache = templates;
}

export function matchGlyph(vector, templates) {
  if (!vector || !templates) return null;

  let best = null;

  for (const [label, samples] of Object.entries(templates)) {
    for (const sample of samples) {
      const sim = 1 - distance(vector, sample);
      if (!best || sim > best.similarity) {
        best = { label, similarity: sim };
      }
    }
  }

  return best;
}