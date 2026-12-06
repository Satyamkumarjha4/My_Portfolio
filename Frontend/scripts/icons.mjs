// Makes the favicon set and the web manifest's icons from public/S.svg (its light colours), into
// public/: favicon.ico (32x32, for the browsers that ask /favicon.ico whatever the page says),
// icon-32.png, apple-touch-icon.png (180), icon-192.png and icon-512.png (site.webmanifest's). Run it
// by hand after changing the logo: npm run icons. The outputs are committed; sharp writes no metadata.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.dirname(fileURLToPath(new URL('.', import.meta.url)));
const PUBLIC = path.join(root, 'public');

// The light theme's paper (src/ui/theme/palettes.ts), behind the touch icon and in the manifest.
export const PAPER = '#F2F0EB';

export const ICONS = [
  { file: 'icon-32.png', size: 32 },
  { file: 'apple-touch-icon.png', size: 180 },
  { file: 'icon-192.png', size: 192 },
  { file: 'icon-512.png', size: 512 },
];

// The logo in its light colours only (the SVG's dark ones follow the system theme, which a PNG cannot).
export const lightSvg = (svg) => svg.replace(/@media\(prefers-color-scheme:dark\)\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/, '');

// An .ico holding one PNG (valid since Windows Vista, and in every current browser).
export const icoOf = (png, size) => {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon
  header.writeUInt16LE(1, 4); // one image
  header.writeUInt8(size >= 256 ? 0 : size, 6);
  header.writeUInt8(size >= 256 ? 0 : size, 7);
  header.writeUInt8(0, 8); // no palette
  header.writeUInt8(0, 9);
  header.writeUInt16LE(1, 10); // planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(png.length, 14);
  header.writeUInt32LE(22, 18); // where the PNG starts
  return Buffer.concat([header, png]);
};

export const makeIcons = async (svg) => {
  const light = Buffer.from(lightSvg(svg));
  const out = {};
  for (const { file, size } of ICONS) {
    let img = sharp(light, { density: 300 }).resize(size, size);
    // iOS fills transparent corners with black: the touch icon is square, on the paper colour (iOS rounds it).
    if (file === 'apple-touch-icon.png') img = img.flatten({ background: PAPER });
    out[file] = await img.png({ compressionLevel: 9 }).toBuffer();
  }
  out['favicon.ico'] = icoOf(out['icon-32.png'], 32);
  return out;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = await makeIcons(fs.readFileSync(path.join(PUBLIC, 'S.svg'), 'utf8'));
  for (const [file, bytes] of Object.entries(files)) {
    fs.writeFileSync(path.join(PUBLIC, file), bytes);
    console.log(`public/${file}  ${(bytes.length / 1024).toFixed(1)} KB`);
  }
}
