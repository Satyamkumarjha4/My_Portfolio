// Makes the site's photos (public/photos/) from the originals in photos/src/, which are not served
// or bundled: Vite serves and copies only public/, and nothing imports photos/. Run it by hand
// after changing an original or a crop: npm run photos.
//
// Each photo is turned upright from its EXIF orientation, cropped, resized and written as WebP.
// sharp writes no metadata unless asked to, so the outputs carry no EXIF, GPS or camera details;
// the check at the end fails if any of them does.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { site } from '../src/config/site.ts';

const root = path.dirname(fileURLToPath(new URL('.', import.meta.url)));
const SRC = path.join(root, 'photos/src');
const OUT = path.join(root, 'public/photos');
const QUALITY = 80;

// The hero's frames show the picture at 300x320 (15:16): see components/hero/PhotoStack.tsx.
const HERO_RATIO = 16 / 15;

// crop: the part of the upright original to keep, in its pixels. For the hero, `width` and the
// ratio give the height, and the face sits in the middle across and a little above it down.
// To add a hero photo: put the original in photos/src/, add a line here (satyam-4, ...) and its
// entry with alt text to `photos` in src/content/site.json (or upload it in the admin), then run npm run photos. The stack takes any number.
export const PHOTOS = [
  { file: 'Professional Indian Business Portrait.png', name: 'satyam-1', crop: { left: 0, top: 100, width: 1000 }, sizes: [1200, 600] },
  { file: 'Professional Portrait in a Modern Office.png', name: 'satyam-2', crop: { left: 40, top: 110, width: 1000 }, sizes: [1200, 600] },
  { file: 'Professional South Asian Man in Navy Suit.png', name: 'satyam-3', crop: { left: 175, top: 100, width: 720 }, sizes: [1200, 600] },
  // A cut-out with no background: `backdrop` sets it on a soft grey like the studio photos', with
  // room added above the head; the crop counts from the top of that room.
  {
    file: 'Young Indian Man in Denim Jacket.png',
    name: 'satyam-4',
    backdrop: { top: 110, centre: '#c6c5c8', edge: '#9c9b9e' },
    crop: { left: 260, top: 47, width: 720 },
    sizes: [1200, 600],
  },
  // The whole width, so the words drawn around the head are not cut in half.
  { file: 'Thoughtful AI Mind Map Portrait.png', name: 'satyam-5', crop: { left: 0, top: 50, width: 1086 }, sizes: [1200, 600] },
  { file: 'Diwali Glow with a Gentle Smile.png', name: 'satyam-6', crop: { left: 0, top: 0, width: 1000 }, sizes: [1200, 600] },
  // The terminus keeps the whole picture: the subject is already in its upper half, on the left.
  // `clear` paints out the words set in the original (the panel would cut them in half at every
  // width): the box becomes the plain background, blended from the rows just above and below it.
  // Remove `clear` to keep the words.
  { file: 'Automate and Amplify Human Potential.png', name: 'terminus', clear: { left: 630, top: 245, width: 980, height: 330 }, sizes: [1920, 960] },
];

const outName = (name, width, i) => (i === 0 ? `${name}.webp` : `${name}-${width}.webp`);

// Fills a box with a vertical blend of the row above it and the row below it, for a plain
// background of smooth colour.
const clearBox = async (input, { left, top, width, height }) => {
  const row = (y) => sharp(input).extract({ left, top: y, width, height: 1 }).removeAlpha().raw().toBuffer();
  const [above, below] = await Promise.all([row(top - 1), row(top + height)]);
  const fill = await sharp(Buffer.concat([above, below]), { raw: { width, height: 2, channels: 3 } })
    .resize({ width, height, fit: 'fill', kernel: 'linear' })
    .png()
    .toBuffer();
  return sharp(input).composite([{ input: fill, left, top }]).png().toBuffer();
};

// Sets a cut-out (a picture with a transparent background) on a radial gradient, lighter in the
// middle, with `top` pixels of it added above the picture.
const onBackdrop = async (input, { top, centre, edge }) => {
  const { width, height } = await sharp(input).metadata();
  const h = height + top;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${h}">
    <radialGradient id="g" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="${centre}"/><stop offset="1" stop-color="${edge}"/></radialGradient>
    <rect width="100%" height="100%" fill="url(#g)"/></svg>`;
  return sharp(Buffer.from(svg)).composite([{ input, left: 0, top }]).flatten().png().toBuffer();
};

const make = async ({ file, name, crop, clear, backdrop, sizes }) => {
  let upright = await sharp(path.join(SRC, file)).rotate().toBuffer();
  if (backdrop) upright = await onBackdrop(upright, backdrop);
  if (clear) upright = await clearBox(upright, clear);
  const written = [];
  for (const [i, width] of sizes.entries()) {
    let img = sharp(upright);
    if (crop) img = img.extract({ left: crop.left, top: crop.top, width: crop.width, height: Math.round(crop.width * HERO_RATIO) });
    const out = path.join(OUT, outName(name, width, i));
    const info = await img.resize({ width, kernel: 'lanczos3' }).webp({ quality: QUALITY, effort: 6, smartSubsample: true }).toFile(out);
    const meta = await sharp(out).metadata();
    if (meta.exif || meta.xmp || meta.iptc || meta.icc) throw new Error(`${out} still has metadata`);
    written.push({ file: path.relative(root, out), width: info.width, height: info.height, kb: +(info.size / 1024).toFixed(1) });
  }
  return written;
};

// The hero photos site.json lists with no crop here, and those made here that site.json does not list.
export const heroMismatch = (photos = PHOTOS, listed = site.photos) => {
  const made = photos.filter((p) => p.crop).map((p) => `/photos/${p.name}.webp`);
  const srcs = listed.map((p) => p.src);
  return { notMade: srcs.filter((s) => !made.includes(s)), notListed: made.filter((s) => !srcs.includes(s)) };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(OUT, { recursive: true });
  for (const photo of PHOTOS) for (const w of await make(photo)) console.log(`${w.file}  ${w.width}x${w.height}  ${w.kb} KB`);
  const { notMade, notListed } = heroMismatch();
  // A photo uploaded in the admin has no crop here: its files are already in public/photos/.
  for (const src of notMade.filter((s) => !fs.existsSync(path.join(OUT, path.basename(s))))) console.warn(`[photos] site.json lists ${src}, but there is no crop for it here and no file: the hero leaves it out`);
  for (const src of notListed) console.warn(`[photos] ${src} is made here, but site.json does not list it: the hero does not show it`);
}
