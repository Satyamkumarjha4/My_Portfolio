import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

// Every image the site serves (public/, the share cards in public/og/ included when they have been
// made) carries no metadata: no EXIF (camera, GPS), no XMP (editor, author, document ids), no text
// chunks. Read from the files' own structure, since sharp's metadata() does not report a PNG's
// text chunks.

const PUBLIC = path.resolve(import.meta.dirname, '../public');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// PNG: chunks after the 8-byte signature (length, type, data, CRC).
const pngChunks = (b) => {
  const out = [];
  for (let i = 8; i + 8 <= b.length; ) {
    const len = b.readUInt32BE(i);
    out.push(b.toString('latin1', i + 4, i + 8));
    i += 12 + len;
  }
  return out;
};
// WebP: a RIFF file of chunks (fourcc, little-endian size, data padded to even).
const webpChunks = (b) => {
  const out = [];
  for (let i = 12; i + 8 <= b.length; ) {
    const size = b.readUInt32LE(i + 4);
    out.push(b.toString('latin1', i, i + 4));
    i += 8 + size + (size % 2);
  }
  return out;
};
// A WebP's canvas size: VP8X (24-bit width-1, height-1), VP8 (14-bit, after the frame tag) or VP8L.
const webpSize = (b) => {
  const kind = b.toString('latin1', 12, 16);
  if (kind === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (kind === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return null;
};
// JPEG: APP1 (0xFFE1) holds EXIF and XMP.
const jpegHasApp1 = (b) => {
  for (let i = 2; i + 4 <= b.length && b[i] === 0xff; ) {
    const marker = b[i + 1];
    if (marker === 0xe1) return true;
    if (marker === 0xda) return false; // start of scan: no more headers
    i += 2 + b.readUInt16BE(i + 2);
  }
  return false;
};

const PNG_META = new Set(['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME']);
const WEBP_META = new Set(['EXIF', 'XMP ']);

const metadataIn = (file) => {
  const b = fs.readFileSync(file);
  if (/\.png$/i.test(file)) return pngChunks(b).filter((c) => PNG_META.has(c));
  if (/\.webp$/i.test(file)) return webpChunks(b).filter((c) => WEBP_META.has(c));
  if (/\.jpe?g$/i.test(file)) return jpegHasApp1(b) ? ['APP1'] : [];
  return [];
};

describe('the images in public/', () => {
  const images = walk(PUBLIC).filter((f) => /\.(png|webp|jpe?g)$/i.test(f));

  it('are there to check', () => {
    expect(images.length).toBeGreaterThan(10);
  });

  it('carry no metadata (EXIF, XMP, text chunks)', () => {
    const found = images.map((f) => [path.relative(PUBLIC, f), metadataIn(f)]).filter(([, m]) => m.length);
    expect(Object.fromEntries(found)).toEqual({});
  });

  it('keep the same width and height as the copies they were made from, where those are kept locally', () => {
    // The blurred project screenshots: their unblurred originals are in project_images_src/ (not in
    // git); a blurred copy must not change the size the pages reserve for it.
    const src = path.resolve(PUBLIC, '../project_images_src');
    if (!fs.existsSync(src)) return;
    const size = (b) => (b.toString('latin1', 0, 4) === 'RIFF' ? webpSize(b) : null);
    for (const file of walk(src)) {
      const rel = path.relative(src, file);
      expect(size(fs.readFileSync(file)), rel).not.toBeNull();
      expect(size(fs.readFileSync(path.join(PUBLIC, 'project_images', rel))), rel).toEqual(size(fs.readFileSync(file)));
    }
  });

  it('their unblurred or original sources stay out of git and out of public/', () => {
    const ignored = fs.readFileSync(path.resolve(PUBLIC, '../.gitignore'), 'utf8').split('\n');
    expect(ignored).toEqual(expect.arrayContaining(['photos/src/', 'project_images_src/']));
    expect(fs.existsSync(path.join(PUBLIC, 'project_images_src'))).toBe(false);
  });

  it('the readers find metadata where there is some', () => {
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('tEXt', 'Author\0x'), chunk('IEND', '')]);
    expect(pngChunks(png)).toEqual(['tEXt', 'IEND']);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), riff('VP8X', 10), riff('EXIF', 3)]);
    expect(webpChunks(webp)).toEqual(['VP8X', 'EXIF']);
    expect(jpegHasApp1(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x04, 0x00, 0x00]))).toBe(true);
    expect(jpegHasApp1(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xda]))).toBe(false);
  });
});

function chunk(type, data) {
  const d = Buffer.from(data, 'latin1');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(d.length);
  return Buffer.concat([len, Buffer.from(type, 'latin1'), d, Buffer.alloc(4)]);
}
function riff(type, size) {
  const len = Buffer.alloc(4);
  len.writeUInt32LE(size);
  return Buffer.concat([Buffer.from(type, 'latin1'), len, Buffer.alloc(size + (size % 2))]);
}
