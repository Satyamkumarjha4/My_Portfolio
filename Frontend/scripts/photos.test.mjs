// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { convertAll, convertPhoto, PHOTOS_DIR, placeholderSvg, widthsFor } from './photos.mjs';

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
  fs.mkdirSync(path.join(dir, 'src'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

// An invented test photo with a camera and a GPS position in its EXIF.
const photoWithGps = (file, width = 2560, height = 1280, format = 'jpeg') =>
  sharp({ create: { width, height, channels: 3, background: { r: 120, g: 110, b: 100 } } })
    .withExif({
      IFD0: { Make: 'TestCam', Model: 'Model 1', Copyright: 'Someone' },
      IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 36/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '77/1 12/1 0/1' },
    })
    [format]()
    .toFile(file);

describe('npm run photos', () => {
  it('makes the terminus photo 2400px and 1200px wide WebP files, with no metadata at all', async () => {
    const original = path.join(dir, 'src/terminus.jpg');
    await photoWithGps(original);
    const before = await sharp(original).metadata();
    expect(before.exif, 'the test photo carries EXIF').toBeDefined();

    const written = await convertPhoto(original, dir);
    expect(written.map((f) => path.basename(f))).toEqual(['terminus.webp', 'terminus-1200.webp']);
    for (const [file, width] of [
      ['terminus.webp', 2400],
      ['terminus-1200.webp', 1200],
    ]) {
      const bytes = fs.readFileSync(path.join(dir, file));
      const meta = await sharp(bytes).metadata();
      expect(meta.format).toBe('webp');
      expect(meta.width).toBe(width);
      expect(meta.height).toBe(width / 2);
      expect(meta.exif).toBeUndefined();
      expect(meta.xmp).toBeUndefined();
      expect(meta.icc).toBeUndefined();
      for (const text of ['Exif', 'GPS', 'TestCam', 'Someone']) expect(bytes.includes(Buffer.from(text)), text).toBe(false);
    }
  });

  it('makes the hero photos 800px and 400px wide, never enlarges, and takes PNG too', async () => {
    await photoWithGps(path.join(dir, 'src/satyam-1.jpeg'), 1000, 1250);
    await photoWithGps(path.join(dir, 'src/satyam-2.png'), 600, 750, 'png');
    fs.writeFileSync(path.join(dir, 'src/notes.txt'), 'not a photo');
    const written = (await convertAll({ srcDir: path.join(dir, 'src'), outDir: dir })).map((f) => path.basename(f));
    expect(written).toEqual(['satyam-1.webp', 'satyam-1-400.webp', 'satyam-2.webp', 'satyam-2-400.webp']);
    expect((await sharp(path.join(dir, 'satyam-1.webp')).metadata()).width).toBe(800);
    expect((await sharp(path.join(dir, 'satyam-1-400.webp')).metadata()).width).toBe(400);
    // 600px wide: kept at 600, not blown up to 800.
    expect((await sharp(path.join(dir, 'satyam-2.webp')).metadata()).width).toBe(600);
  });

  it('has the widths the request asked for', () => {
    expect(widthsFor('terminus')).toEqual([2400, 1200]);
    expect(widthsFor('satyam-3')).toEqual([800, 400]);
  });

  it('does nothing without originals', async () => {
    expect(await convertAll({ srcDir: path.join(dir, 'missing'), outDir: dir })).toEqual([]);
  });

  it('ships a placeholder for the terminus: the files exist, at their widths, with no text in the drawing', async () => {
    expect((await sharp(path.join(PHOTOS_DIR, 'terminus.webp')).metadata()).width).toBe(2400);
    expect((await sharp(path.join(PHOTOS_DIR, 'terminus-1200.webp')).metadata()).width).toBe(1200);
    expect(placeholderSvg()).not.toContain('<text');
  });
});
