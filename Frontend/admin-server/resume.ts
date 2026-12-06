// The résumé as a PDF uploaded in the admin: saved at one path that never changes (/resume.pdf), so
// the site's "Download résumé" link stays the same. Its metadata is taken out before it is saved: the
// document information (author, creator, producer, title, subject, keywords, dates), every XMP
// metadata stream (the document's, the pages', the images'), and the private data that drawing apps
// leave (PieceInfo). Its text goes through the content guard (no forbidden term, no phone number), and
// it is refused if it is encrypted, too large or not a PDF. The uploaded file itself is never written.
import fs from 'node:fs';
import path from 'node:path';
import { PDFDict, PDFDocument, PDFName, PDFRawStream, PDFRef, PDFStream } from 'pdf-lib';
import { extractText, getDocumentProxy } from 'unpdf';
import { guardProblems } from './content-check.ts';
import { writeAtomic } from './content-store.ts';
import { AdminError } from './errors.ts';

export const RESUME_PATH = '/resume.pdf';
export const MAX_RESUME_BYTES = 3 * 1024 * 1024;
export const MAX_RESUME_PAGES = 10;

const fail = (message: string, status = 400, details?: Record<string, unknown>) => new AdminError(message, { status, step: 'upload', details });

const STRIP_KEYS = ['Metadata', 'PieceInfo'].map((k) => PDFName.of(k));

// The PDF without its metadata, as bytes. pdf-lib writes every object it holds, referenced or not,
// so the metadata objects are deleted from the file, not just unlinked.
export const stripPdfMetadata = async (bytes: Uint8Array): Promise<Uint8Array> => {
  // updateMetadata: false, or pdf-lib would write its own producer and dates.
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const { context } = pdf;
  const info = context.trailerInfo.Info;
  if (info instanceof PDFRef) context.delete(info);
  context.trailerInfo.Info = undefined;
  // pdf-lib keeps the document id; it carries no personal data, but a fresh file needs none.
  context.trailerInfo.ID = undefined;
  for (const [, object] of context.enumerateIndirectObjects()) {
    const dict = object instanceof PDFDict ? object : object instanceof PDFStream || object instanceof PDFRawStream ? object.dict : null;
    if (!dict) continue;
    for (const key of STRIP_KEYS) {
      const value = dict.get(key);
      if (value instanceof PDFRef) context.delete(value);
      dict.delete(key);
    }
  }
  return pdf.save({ useObjectStreams: false, updateFieldAppearances: false });
};

export interface ResumeInput {
  dataBase64?: unknown;
}

export const saveResume = async (publicDir: string, { dataBase64 }: ResumeInput) => {
  if (typeof dataBase64 !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(dataBase64)) throw fail('dataBase64 must be the base64 of a PDF');
  const bytes = Buffer.from(dataBase64, 'base64');
  if (bytes.length > MAX_RESUME_BYTES) throw fail(`The PDF is larger than ${MAX_RESUME_BYTES / 1024 / 1024} MB`, 413);
  if (bytes.subarray(0, 5).toString('latin1') !== '%PDF-') throw fail('The file is not a PDF');

  let clean: Uint8Array;
  try {
    clean = await stripPdfMetadata(bytes);
  } catch (err) {
    if (err instanceof Error && /encrypt/i.test(err.message)) throw fail('The PDF is encrypted (password-protected). Save it without a password and upload it again.');
    throw fail('The PDF could not be read');
  }

  // Its words, through the content guard: a résumé is where a phone number would most likely be.
  let text: string;
  let pages: number;
  try {
    const doc = await getDocumentProxy(new Uint8Array(clean));
    pages = doc.numPages;
    if (pages > MAX_RESUME_PAGES) throw fail(`The PDF has ${pages} pages; at most ${MAX_RESUME_PAGES}`);
    text = (await extractText(doc, { mergePages: true })).text;
  } catch (err) {
    if (err instanceof AdminError) throw err;
    throw fail('The PDF’s text could not be read');
  }
  const problems = guardProblems(text, 'résumé PDF');
  if (problems.length) throw fail(`Not saved:\n${problems.join('\n')}`, 422, { errors: problems });

  const target = path.join(publicDir, RESUME_PATH.slice(1));
  fs.mkdirSync(path.dirname(target), { recursive: true });
  await writeAtomic(target, Buffer.from(clean));
  return { path: RESUME_PATH, bytes: clean.length, pages };
};
