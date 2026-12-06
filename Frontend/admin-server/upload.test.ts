// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { metadataOf } from './photos.ts';
import { gpsJpeg } from './photo-fixtures.ts';
import { detectImageType, MAX_IMAGE_BYTES, resolveUploadDir, sanitizeFilename, saveUpload, UPLOAD_DIRS } from './upload.ts';

// Real images (they are decoded and written again), 8×8.
let PNG: Buffer;
let JPG: Buffer;
let WEBP: Buffer;
beforeAll(async () => {
  const img = () => sharp({ create: { width: 8, height: 8, channels: 3, background: '#336699' } });
  [PNG, JPG, WEBP] = await Promise.all([img().png().toBuffer(), img().jpeg().toBuffer(), img().webp().toBuffer()]);
});
const b64 = (b: Buffer) => b.toString('base64');

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'upload-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const rejects = async (p: Promise<unknown>) => (await p.then(() => null, (e) => e)) as { message: string; status: number; details?: Record<string, unknown> };

describe('detectImageType', () => {
  it('recognises png, jpeg and webp by magic bytes', () => {
    expect(detectImageType(PNG)).toBe('png');
    expect(detectImageType(JPG)).toBe('jpg');
    expect(detectImageType(WEBP)).toBe('webp');
    expect(detectImageType(Buffer.from('<svg></svg>'))).toBeNull();
    expect(detectImageType(Buffer.from('GIF89a'))).toBeNull();
  });
});

describe('sanitizeFilename', () => {
  it('lowercases, replaces unsafe characters and normalises jpeg', () => {
    expect(sanitizeFilename('My Photo (1).JPEG')).toEqual({ base: 'my-photo-1', ext: 'jpg' });
    expect(sanitizeFilename('a.b.png')).toEqual({ base: 'a.b', ext: 'png' });
  });
  it('drops any directory part, so traversal cannot escape', () => {
    expect(sanitizeFilename('../../etc/evil.png').base).toBe('evil');
    expect(sanitizeFilename('C:\\Users\\x\\pic.webp')).toEqual({ base: 'pic', ext: 'webp' });
  });
  it('rejects other extensions, empty names and non-strings', () => {
    expect(() => sanitizeFilename('x.svg')).toThrow(/Only/);
    expect(() => sanitizeFilename('x.gif')).toThrow();
    expect(() => sanitizeFilename('noext')).toThrow();
    expect(() => sanitizeFilename('....png')).toThrow(/usable/);
    expect(() => sanitizeFilename(42)).toThrow();
  });
  it('caps the length', () => {
    expect(sanitizeFilename(`${'a'.repeat(300)}.png`).base.length).toBeLessThanOrEqual(95);
  });
});

describe('saveUpload', () => {
  it('saves into project_images and returns the public path', async () => {
    const res = await saveUpload(dir, { filename: 'Shot One.png', dataBase64: b64(PNG) });
    expect(res.path).toBe('/project_images/shot-one.png');
    expect(detectImageType(fs.readFileSync(path.join(dir, 'project_images/shot-one.png')))).toBe('png');
    expect(fs.readdirSync(path.join(dir, 'project_images'))).toEqual(['shot-one.png']); // no temp files left
  });

  it('rejects content that is not the type the name claims', async () => {
    expect((await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: b64(Buffer.from('<svg/>')) }))).message).toMatch(/not a PNG/);
    expect((await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: b64(JPG) }))).message).toMatch(/JPEG|JPG/);
    expect(fs.existsSync(path.join(dir, 'project_images/x.png'))).toBe(false);
  });

  it('rejects files over 1 MB', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_IMAGE_BYTES)]);
    const err = await rejects(saveUpload(dir, { filename: 'big.png', dataBase64: b64(big) }));
    expect(err.status).toBe(413);
  });

  it('rejects malformed base64', async () => {
    expect((await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: 'not base64!!' }))).status).toBe(400);
    expect((await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: undefined }))).status).toBe(400);
  });

  it('refuses to overwrite unless asked, and suggests a free name', async () => {
    await saveUpload(dir, { filename: 'a.png', dataBase64: b64(PNG) });
    const err = await rejects(saveUpload(dir, { filename: 'a.png', dataBase64: b64(PNG) }));
    expect(err.status).toBe(409);
    expect(err.details).toEqual({ suggestion: 'a-1.png' });
    const bigger = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#ff0000' } }).png().toBuffer();
    const again = await saveUpload(dir, { filename: 'a.png', dataBase64: b64(bigger), overwrite: true });
    expect((await sharp(path.join(dir, 'project_images/a.png')).metadata()).width).toBe(64);
    expect(again.bytes).toBe(fs.statSync(path.join(dir, 'project_images/a.png')).size);
  });

  it('saves into an allowed folder chosen with `dir`', async () => {
    const res = await saveUpload(dir, { filename: 'Cert.png', dataBase64: b64(PNG), dir: 'achievement_images' });
    expect(res.path).toBe('/achievement_images/cert.png');
    expect(fs.existsSync(path.join(dir, 'achievement_images/cert.png'))).toBe(true);
    expect(fs.existsSync(path.join(dir, 'project_images'))).toBe(false);
    // the folder is part of the "already exists" check
    const err = await rejects(saveUpload(dir, { filename: 'cert.png', dataBase64: b64(PNG), dir: 'achievement_images' }));
    expect(err.status).toBe(409);
    expect(err.message).toMatch(/^achievement_images\/cert\.png already exists/);
  });

  it.each(['../src', 'project_images/../x', '/etc', 'public', '', 42, {}])('rejects the folder %j', async (bad) => {
    const err = await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: b64(PNG), dir: bad }));
    expect(err.status).toBe(400);
    expect(err.message).toMatch(/dir must be one of/);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});

describe('saveUpload strips metadata', () => {
  it('a JPEG with GPS, camera and author EXIF comes out with no metadata at all, upright', async () => {
    const input = await gpsJpeg();
    expect((await metadataOf(input)).exif).toBe(true);
    const res = await saveUpload(dir, { filename: 'phone.jpg', dataBase64: b64(input) });
    const out = fs.readFileSync(path.join(dir, res.path));
    expect(await metadataOf(out)).toEqual({ exif: false, xmp: false, iptc: false, icc: false });
    expect(out.includes(Buffer.from('TestCam'))).toBe(false);
  });

  it('refuses a file that only looks like an image', async () => {
    const fake = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
    expect((await rejects(saveUpload(dir, { filename: 'x.png', dataBase64: b64(fake) }))).message).toMatch(/could not be read/);
  });
});

describe('resolveUploadDir', () => {
  it('defaults to project_images and accepts exactly the allowlist', () => {
    expect(resolveUploadDir(undefined)).toBe('project_images');
    expect(resolveUploadDir(null)).toBe('project_images');
    for (const d of UPLOAD_DIRS) expect(resolveUploadDir(d)).toBe(d);
    expect(UPLOAD_DIRS).toEqual(['project_images', 'achievement_images']);
  });
});
