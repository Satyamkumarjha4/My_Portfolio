// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { detectImageType, MAX_IMAGE_BYTES, resolveUploadDir, sanitizeFilename, saveUpload, UPLOAD_DIRS } from './upload.ts';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(8)]);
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
    expect(fs.readFileSync(path.join(dir, 'project_images/shot-one.png')).equals(PNG)).toBe(true);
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
    const again = await saveUpload(dir, { filename: 'a.png', dataBase64: b64(Buffer.concat([PNG, Buffer.alloc(4)])), overwrite: true });
    expect(again.bytes).toBe(PNG.length + 4);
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

describe('resolveUploadDir', () => {
  it('defaults to project_images and accepts exactly the allowlist', () => {
    expect(resolveUploadDir(undefined)).toBe('project_images');
    expect(resolveUploadDir(null)).toBe('project_images');
    for (const d of UPLOAD_DIRS) expect(resolveUploadDir(d)).toBe(d);
    expect(UPLOAD_DIRS).toEqual(['project_images', 'achievement_images']);
  });
});
