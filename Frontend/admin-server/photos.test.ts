// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GPS_TAG, gpsJpeg } from './photo-fixtures.ts';
import { MAX_PHOTO_BYTES, metadataOf, savePhoto } from './photos.ts';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const b64 = (b: Buffer) => b.toString('base64');
const rejects = async (p: Promise<unknown>) => (await p.then(() => null, (e) => e)) as { message: string; status: number };
const files = () => fs.readdirSync(dir, { recursive: true }).map(String).filter((f) => f.includes('.')).sort();
const NONE = { exif: false, xmp: false, iptc: false, icc: false };

describe('savePhoto: the hero', () => {
  it('a phone photo with GPS comes out as two WebPs at 1200×1280 and 600×640, with no metadata, and nothing else is written', async () => {
    const input = await gpsJpeg();
    expect((await sharp(input).metadata()).exif?.includes(GPS_TAG)).toBe(true);
    const res = await savePhoto(dir, { kind: 'hero', dataBase64: b64(input) });
    expect(res.src).toMatch(/^\/photos\/hero-[0-9a-f]{10}\.webp$/);
    expect(res.small).toBe(res.src.replace('.webp', '-600.webp'));
    expect([res.width, res.height]).toEqual([1200, 1280]);
    for (const [src, w, h] of [[res.src, 1200, 1280], [res.small!, 600, 640]] as const) {
      const out = fs.readFileSync(path.join(dir, src));
      const m = await sharp(out).metadata();
      expect([m.format, m.width, m.height]).toEqual(['webp', w, h]);
      expect(await metadataOf(out)).toEqual(NONE);
      expect(out.includes(Buffer.from('TestCam'))).toBe(false);
    }
    // The original is never written: only the two WebPs.
    expect(files()).toEqual([res.src.slice(1), res.small!.slice(1)].sort());
  });

  it('turns the photo upright from its EXIF orientation', async () => {
    // Stored 1400×1000 with orientation 6 (turn 90°): upright it is 1000×1400, wide enough for the hero.
    const sideways = await sharp({ create: { width: 1400, height: 1000, channels: 3, background: '#888' } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    const res = await savePhoto(dir, { kind: 'hero', dataBase64: b64(sideways) });
    expect([res.width, res.height]).toEqual([1200, 1280]);
    expect(await metadataOf(fs.readFileSync(path.join(dir, res.src)))).toEqual(NONE);
  });

  it('the same photo twice is the same file', async () => {
    const input = await gpsJpeg();
    const a = await savePhoto(dir, { kind: 'hero', dataBase64: b64(input) });
    const b = await savePhoto(dir, { kind: 'hero', dataBase64: b64(input) });
    expect(b.src).toBe(a.src);
  });
});

describe('savePhoto: the terminus and the case files', () => {
  it('terminus: the whole picture at 1920 and 960 wide, its size, and the colour of its bottom edge', async () => {
    const input = await sharp({ create: { width: 2400, height: 1350, channels: 3, background: '#1a2a40' } }).withExif({ IFD0: { Artist: 'Someone' } }).png().toBuffer();
    const res = await savePhoto(dir, { kind: 'terminus', dataBase64: b64(input) });
    expect(res.src).toMatch(/^\/photos\/terminus-[0-9a-f]{10}\.webp$/);
    expect(res.small).toBe(res.src.replace('.webp', '-960.webp'));
    expect([res.width, res.height]).toEqual([1920, 1080]);
    expect(res.edge).toMatch(/^#1[89a-c]2[89a-c]4[0-2]$/);
    expect(await metadataOf(fs.readFileSync(path.join(dir, res.src)))).toEqual(NONE);
  });

  it('case: the project’s folder, its next number, 1600 and 800 wide, never enlarged', async () => {
    fs.mkdirSync(path.join(dir, 'project_images/car'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'project_images/car/1.webp'), 'x');
    fs.writeFileSync(path.join(dir, 'project_images/car/2.webp'), 'x');
    const res = await savePhoto(dir, { kind: 'case', folder: 'car', dataBase64: b64(await gpsJpeg(1200, 750)) });
    expect(res).toMatchObject({ src: '/project_images/car/3.webp', small: '/project_images/car/3-800.webp', width: 1200, height: 750 });
    expect((await sharp(path.join(dir, res.small!)).metadata()).width).toBe(800);
    expect(await metadataOf(fs.readFileSync(path.join(dir, res.src)))).toEqual(NONE);
  });

  it('achievement: one size in achievement_images', async () => {
    const res = await savePhoto(dir, { kind: 'achievement', dataBase64: b64(await gpsJpeg(800, 600)) });
    expect(res.src).toMatch(/^\/achievement_images\/achievement-[0-9a-f]{10}\.webp$/);
    expect(res.small).toBeUndefined();
  });
});

describe('savePhoto: limits', () => {
  it('refuses an unknown kind, a bad folder, a non-image, a damaged image, a too-small photo and a too-large file', async () => {
    const ok = b64(await gpsJpeg());
    expect((await rejects(savePhoto(dir, { kind: 'other', dataBase64: ok }))).message).toMatch(/kind must be/);
    for (const folder of ['../x', 'A', '', undefined]) expect((await rejects(savePhoto(dir, { kind: 'case', folder, dataBase64: ok }))).message).toMatch(/folder/);
    expect((await rejects(savePhoto(dir, { kind: 'hero', dataBase64: b64(Buffer.from('<svg onload=x>')) }))).message).toMatch(/not a PNG, JPEG or WebP/);
    expect((await rejects(savePhoto(dir, { kind: 'hero', dataBase64: b64(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(64)])) }))).message).toMatch(/could not be read/);
    expect((await rejects(savePhoto(dir, { kind: 'hero', dataBase64: b64(await gpsJpeg(400, 500)) }))).message).toMatch(/at least 600 px/);
    const big = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(MAX_PHOTO_BYTES)]);
    expect((await rejects(savePhoto(dir, { kind: 'hero', dataBase64: b64(big) }))).status).toBe(413);
    expect((await rejects(savePhoto(dir, { kind: 'hero', dataBase64: 'not base64!' }))).status).toBe(400);
    expect(files()).toEqual([]);
  });
});
