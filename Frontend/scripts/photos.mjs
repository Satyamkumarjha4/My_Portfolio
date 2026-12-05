// The site's photos, from the originals: every public/photos/src/<name>.(jpg|jpeg|png) becomes
// WebP in public/photos/, at two widths (quality 80), turned the right way up and with all its
// metadata left out (EXIF, GPS, camera, colour profile notes):
//   terminus             -> terminus.webp (2400px wide) and terminus-1200.webp
//   satyam-1, -2, -3     -> satyam-1.webp (800px) and satyam-1-400.webp
//   anything else        -> <name>.webp (1600px) and <name>-800.webp
// A smaller original is never enlarged. The originals stay out of git (.gitignore) and out of the
// build (scripts/postbuild.mjs removes dist/photos/src).
//
//   npm run photos                       converts every original, overwriting the WebP files
//   node scripts/photos.mjs --placeholder  (re)makes the terminus placeholder, a quiet gradient
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PHOTOS_DIR = path.join(root, 'public/photos');
export const QUALITY = 80;

// [large, small] widths per photo.
export const widthsFor = (name) => (name === 'terminus' ? [2400, 1200] : /^satyam-\d+$/.test(name) ? [800, 400] : [1600, 800]);

const ORIGINAL = /\.(jpe?g|png)$/i;

// Writes <name>.webp and <name>-<small>.webp for one original; returns the files written.
export const convertPhoto = async (file, outDir = PHOTOS_DIR) => {
  const name = path.basename(file).replace(ORIGINAL, '');
  const [large, small] = widthsFor(name);
  const written = [];
  for (const [width, out] of [
    [large, `${name}.webp`],
    [small, `${name}-${small}.webp`],
  ]) {
    const target = path.join(outDir, out);
    // rotate(): apply the EXIF orientation before the metadata goes (sharp keeps none by default).
    await sharp(file).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(target);
    written.push(target);
  }
  return written;
};

export const convertAll = async ({ srcDir = path.join(PHOTOS_DIR, 'src'), outDir = PHOTOS_DIR } = {}) => {
  if (!fs.existsSync(srcDir)) return [];
  const originals = fs.readdirSync(srcDir).filter((f) => ORIGINAL.test(f)).sort();
  const written = [];
  for (const f of originals) written.push(...(await convertPhoto(path.join(srcDir, f), outDir)));
  return written;
};

// The stand-in for the terminus photo until there is a real one: a calm warm-grey gradient with a
// faint pattern of thin lines, no text.
export const placeholderSvg = (w = 2400, h = 1350) => {
  const lines = [];
  for (let y = 36; y < h; y += 36) lines.push(`<path d="M0 ${y} H${w}" stroke="#ffffff" stroke-opacity="${y % 108 === 0 ? 0.07 : 0.035}" stroke-width="2"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#8f8a80"/>
      <stop offset="0.55" stop-color="#5f5b54"/>
      <stop offset="1" stop-color="#34322e"/>
    </linearGradient>
    <radialGradient id="l" cx="0.78" cy="0.18" r="0.7">
      <stop offset="0" stop-color="#f3eee4" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#f3eee4" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>
  <rect width="${w}" height="${h}" fill="url(#l)"/>
  ${lines.join('\n  ')}
</svg>`;
};

export const writePlaceholder = async (outDir = PHOTOS_DIR) => {
  fs.mkdirSync(outDir, { recursive: true });
  const [large, small] = widthsFor('terminus');
  const svg = Buffer.from(placeholderSvg(large, Math.round((large * 9) / 16)));
  await sharp(svg).webp({ quality: QUALITY }).toFile(path.join(outDir, 'terminus.webp'));
  await sharp(svg).resize({ width: small }).webp({ quality: QUALITY }).toFile(path.join(outDir, `terminus-${small}.webp`));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--placeholder')) {
    await writePlaceholder();
    console.log('[photos] wrote the terminus placeholder to public/photos/');
  } else {
    const written = await convertAll();
    if (!written.length) console.log('[photos] nothing to convert: put originals in public/photos/src/ (<name>.jpg, .jpeg or .png)');
    for (const f of written) console.log(`[photos] wrote ${path.relative(root, f)} (${(fs.statSync(f).size / 1024).toFixed(0)} kB)`);
  }
}
