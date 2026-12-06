// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { ICONS, icoOf, lightSvg, makeIcons } from './icons.mjs';

const root = path.resolve(import.meta.dirname, '..');
const svg = fs.readFileSync(path.join(root, 'public/S.svg'), 'utf8');

describe('the favicon set and the manifest', () => {
  it('index.html links the favicon, the SVG icon, the touch icon and the manifest, and every file is there', () => {
    const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
    for (const href of ['/favicon.ico', '/S.svg', '/apple-touch-icon.png', '/site.webmanifest']) {
      expect(html).toContain(`href="${href}"`);
      expect(fs.existsSync(path.join(root, 'public', href))).toBe(true);
    }
  });

  it('the manifest names the site and points at icons of the sizes it says', async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/site.webmanifest'), 'utf8'));
    expect(manifest).toMatchObject({ name: 'Satyam Kumar Jha', start_url: '/' });
    for (const icon of manifest.icons) {
      const m = await sharp(path.join(root, 'public', icon.src)).metadata();
      expect(`${m.width}x${m.height}`).toBe(icon.sizes);
    }
  });

  it('the committed icons have their sizes and no metadata; the touch icon has no transparent corners', async () => {
    for (const { file, size } of ICONS) {
      const m = await sharp(path.join(root, 'public', file)).metadata();
      expect([m.width, m.height, m.exif, m.xmp]).toEqual([size, size, undefined, undefined]);
    }
    const touch = await sharp(path.join(root, 'public/apple-touch-icon.png')).ensureAlpha().raw().toBuffer();
    expect(touch[3]).toBe(255);
    const ico = fs.readFileSync(path.join(root, 'public/favicon.ico'));
    expect([ico.readUInt16LE(2), ico[6], (await sharp(ico.subarray(22)).metadata()).width]).toEqual([1, 32, 32]);
  });

  it('the script makes the same set', async () => {
    const made = await makeIcons(svg);
    expect(Object.keys(made).sort()).toEqual([...ICONS.map((i) => i.file), 'favicon.ico'].sort());
  });

  it('uses the light colours only, and wraps a PNG in a valid .ico header', () => {
    expect(lightSvg(svg)).not.toContain('prefers-color-scheme');
    expect(lightSvg(svg)).toContain('#F2F0EB');
    const ico = icoOf(Buffer.from([1, 2, 3]), 32);
    expect([ico.readUInt16LE(2), ico.readUInt16LE(4), ico[6], ico.readUInt32LE(14), ico.readUInt32LE(18)]).toEqual([1, 1, 32, 3, 22]);
  });
});
