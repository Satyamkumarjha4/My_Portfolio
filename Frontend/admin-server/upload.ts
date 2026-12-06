import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { AdminError } from './errors.ts';
import { writeAtomic } from './content-store.ts';

export const MAX_IMAGE_BYTES = 1024 * 1024;
// Folders under public/ that uploads may go to. Anything else is refused.
export const UPLOAD_DIRS = ['project_images', 'achievement_images'] as const;
export type UploadDir = (typeof UPLOAD_DIRS)[number];
const IMAGE_DIR: UploadDir = 'project_images'; // default

type ImageType = 'png' | 'jpg' | 'webp';

// Identify the image by its magic bytes, not by the name the browser sent.
export const detectImageType = (buf: Buffer): ImageType | null => {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
};

const EXT: Record<string, ImageType> = { png: 'png', jpg: 'jpg', jpeg: 'jpg', webp: 'webp' };

// "My Photo (1).JPEG" -> { base: "my-photo-1", ext: "jpg" }. Throws on anything unusable.
export const sanitizeFilename = (input: unknown): { base: string; ext: ImageType } => {
  if (typeof input !== 'string') throw new AdminError('filename is required', { status: 400, step: 'upload' });
  const leaf = input.split(/[\\/]/).pop() ?? '';
  const dot = leaf.lastIndexOf('.');
  const ext = EXT[dot >= 0 ? leaf.slice(dot + 1).toLowerCase() : ''];
  if (!ext) throw new AdminError('Only .png, .jpg/.jpeg and .webp images are allowed', { status: 400, step: 'upload' });
  const base = leaf
    .slice(0, dot)
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 95);
  if (!base) throw new AdminError('Filename has no usable characters', { status: 400, step: 'upload' });
  return { base, ext };
};

export interface UploadInput {
  filename?: unknown;
  dataBase64?: unknown;
  overwrite?: unknown;
  dir?: unknown; // one of UPLOAD_DIRS; defaults to project_images
}

const freeName = (dir: string, base: string, ext: string) => {
  for (let n = 1; n < 1000; n++) {
    const candidate = `${base}-${n}.${ext}`;
    if (!fs.existsSync(path.join(dir, candidate))) return candidate;
  }
  return `${base}-${Date.now()}.${ext}`;
};

// Saves to public/<dir>/ (dir is one of UPLOAD_DIRS). Returns the public path ("/project_images/x.png").
export const resolveUploadDir = (input: unknown): UploadDir => {
  if (input === undefined || input === null) return IMAGE_DIR;
  const match = UPLOAD_DIRS.find((d) => d === input);
  if (!match) throw new AdminError(`dir must be one of: ${UPLOAD_DIRS.join(', ')}`, { status: 400, step: 'upload' });
  return match;
};

export const saveUpload = async (publicDir: string, { filename, dataBase64, overwrite, dir: dirInput }: UploadInput) => {
  const folder = resolveUploadDir(dirInput);
  const { base, ext } = sanitizeFilename(filename);
  if (typeof dataBase64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(dataBase64)) {
    throw new AdminError('dataBase64 must be base64-encoded image data', { status: 400, step: 'upload' });
  }
  const bytes = Buffer.from(dataBase64, 'base64');
  if (bytes.length > MAX_IMAGE_BYTES) throw new AdminError('Image is larger than 1 MB', { status: 413, step: 'upload' });
  const type = detectImageType(bytes);
  if (!type) throw new AdminError('File is not a PNG, JPEG or WebP image', { status: 400, step: 'upload' });
  if (type !== ext) throw new AdminError(`File content is ${type.toUpperCase()} but the name ends in .${ext}`, { status: 400, step: 'upload' });

  // Written again in its own format, upright, with no metadata (EXIF and its GPS, XMP, IPTC, ICC):
  // the uploaded file itself is never saved.
  let clean: Buffer;
  try {
    const image = sharp(bytes, { limitInputPixels: 60_000_000, failOn: 'error' }).rotate();
    clean = await (type === 'png' ? image.png({ compressionLevel: 9 }) : type === 'jpg' ? image.jpeg({ quality: 90, mozjpeg: true }) : image.webp({ quality: 90 })).toBuffer();
  } catch {
    throw new AdminError('The image could not be read (damaged, or too many pixels)', { status: 400, step: 'upload' });
  }

  const dir = path.join(publicDir, folder);
  fs.mkdirSync(dir, { recursive: true });
  const name = `${base}.${ext}`;
  const target = path.join(dir, name);
  if (fs.existsSync(target) && overwrite !== true) {
    throw new AdminError(`${folder}/${name} already exists`, {
      status: 409,
      step: 'upload',
      details: { suggestion: freeName(dir, base, ext) },
    });
  }
  await writeAtomic(target, clean);
  return { path: `/${folder}/${name}`, bytes: clean.length };
};
