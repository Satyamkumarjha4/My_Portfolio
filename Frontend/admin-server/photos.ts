// Photos uploaded in the admin, made the way the site's own are (scripts/photos.mjs): turned upright
// from their EXIF orientation, resized to the sizes the page asks for and written as WebP. sharp
// writes no metadata unless asked to, so EXIF (GPS, camera, dates), XMP, IPTC and ICC never reach
// public/; the result is read back and refused if any of it is there. The original is only held in
// memory: it is never written anywhere, so it can never be served.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { SLUG_PATTERN } from '../src/content/slug.ts';
import { writeAtomic } from './content-store.ts';
import { AdminError } from './errors.ts';
import { detectImageType } from './upload.ts';

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
// A decompression bomb (a small file that opens into a huge picture) is refused before it is decoded.
const MAX_PIXELS = 60_000_000;
const QUALITY = 80;
// The hero's frames show the picture at 15:16 (components/hero/PhotoStack.tsx).
const HERO_RATIO = 16 / 15;

export const PHOTO_KINDS = {
  // The hero's stack: 1200 and 600 wide, 15:16, cut around what draws the eye (a face).
  hero: { dir: 'photos', sizes: [1200, 600], minWidth: 600 },
  // Behind the terminus card: the whole picture, 1920 and 960 wide.
  terminus: { dir: 'photos', sizes: [1920, 960], minWidth: 960 },
  // A case file's pictures (card image, screenshots, figures): /project_images/<slug>/<n>.webp, 1600
  // wide with <n>-800.webp beside it (src/content/images.ts gives the page both).
  case: { dir: 'project_images', sizes: [1600, 800], minWidth: 400 },
  // An achievement's picture, one size.
  achievement: { dir: 'achievement_images', sizes: [1200], minWidth: 200 },
} as const;
export type PhotoKind = keyof typeof PHOTO_KINDS;

export interface PhotoInput {
  kind?: unknown;
  dataBase64?: unknown;
  // For `case`: the project's slug, the folder its pictures go in.
  folder?: unknown;
}

export interface PhotoResult {
  src: string;
  small?: string;
  width: number;
  height: number;
  bytes: number;
  // For `terminus`: the colour of the picture's bottom edge (the card below it on phones).
  edge?: string;
}

const fail = (message: string, status = 400) => new AdminError(message, { status, step: 'upload' });

// Is any metadata left in an image? (EXIF, XMP, IPTC, ICC.)
export const metadataOf = async (bytes: Buffer) => {
  const m = await sharp(bytes).metadata();
  return { exif: !!m.exif, xmp: !!m.xmp, iptc: !!m.iptc, icc: !!m.icc };
};
const hasMetadata = async (bytes: Buffer) => Object.values(await metadataOf(bytes)).some(Boolean);

const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0');

const decodeInput = (dataBase64: unknown) => {
  if (typeof dataBase64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(dataBase64)) throw fail('dataBase64 must be base64-encoded image data');
  const bytes = Buffer.from(dataBase64, 'base64');
  if (bytes.length > MAX_PHOTO_BYTES) throw fail(`The photo is larger than ${MAX_PHOTO_BYTES / 1024 / 1024} MB`, 413);
  if (!detectImageType(bytes)) throw fail('The file is not a PNG, JPEG or WebP image');
  return bytes;
};

const upright = async (bytes: Buffer) => {
  try {
    const image = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: 'error' }).rotate();
    const { data, info } = await image.toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    throw fail('The image could not be read (damaged, or too many pixels)');
  }
};

const nextNumber = (dir: string) => {
  const taken = fs.existsSync(dir) ? fs.readdirSync(dir).map((f) => /^(\d+)\.webp$/.exec(f)?.[1]).filter(Boolean).map(Number) : [];
  return Math.max(0, ...taken) + 1;
};

export const savePhoto = async (publicDir: string, { kind, dataBase64, folder }: PhotoInput): Promise<PhotoResult> => {
  if (typeof kind !== 'string' || !(kind in PHOTO_KINDS)) throw fail(`kind must be one of: ${Object.keys(PHOTO_KINDS).join(', ')}`);
  const spec = PHOTO_KINDS[kind as PhotoKind];
  if (kind === 'case' && (typeof folder !== 'string' || !SLUG_PATTERN.test(folder) || folder.length > 60)) throw fail('folder must be the project’s slug');
  const input = await upright(decodeInput(dataBase64));
  if (input.width < spec.minWidth) throw fail(`The photo is ${input.width} px wide; it needs to be at least ${spec.minWidth} px`);

  const outputs: Buffer[] = [];
  for (const width of spec.sizes) {
    let img = sharp(input.data);
    img =
      kind === 'hero'
        ? img.resize({ width, height: Math.round(width * HERO_RATIO), fit: 'cover', position: sharp.strategy.attention, kernel: 'lanczos3' })
        : img.resize({ width, withoutEnlargement: true, kernel: 'lanczos3' });
    outputs.push(await img.webp({ quality: QUALITY, effort: 6, smartSubsample: true }).toBuffer());
  }
  for (const out of outputs) if (await hasMetadata(out)) throw fail('The photo still had metadata after it was converted; nothing was saved', 500);

  // Where the files go: hero-<hash>.webp (and -600), terminus-<hash>.webp (and -960), the project's
  // next number, or achievement-<hash>.webp. A content hash: the same photo twice is the same file.
  const hash = crypto.createHash('sha256').update(outputs[0]).digest('hex').slice(0, 10);
  const dir = path.join(publicDir, spec.dir, kind === 'case' ? (folder as string) : '');
  const base = kind === 'case' ? String(nextNumber(dir)) : `${kind}-${hash}`;
  const names = spec.sizes.map((w, i) => (i === 0 ? `${base}.webp` : `${base}-${w}.webp`));
  fs.mkdirSync(dir, { recursive: true });
  for (const [i, out] of outputs.entries()) await writeAtomic(path.join(dir, names[i]), out);

  const rel = (name: string) => `/${path.relative(publicDir, path.join(dir, name)).split(path.sep).join('/')}`;
  const { width, height } = await sharp(outputs[0]).metadata();
  const result: PhotoResult = { src: rel(names[0]), width: width ?? 0, height: height ?? 0, bytes: outputs[0].length };
  if (names[1]) result.small = rel(names[1]);
  if (kind === 'terminus') {
    const row = await sharp(outputs[0]).extract({ left: 0, top: (height ?? 1) - 1, width: width ?? 1, height: 1 }).stats();
    result.edge = `#${row.channels.slice(0, 3).map((c) => hex(c.mean)).join('')}`;
  }
  return result;
};
