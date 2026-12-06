// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';
import { getMeta } from 'unpdf';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MAX_RESUME_BYTES, saveResume, stripPdfMetadata } from './resume.ts';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'resume-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const b64 = (b: Uint8Array) => Buffer.from(b).toString('base64');
const rejects = async (p: Promise<unknown>) => (await p.then(() => null, (e) => e)) as { message: string; status: number };

const XMP = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?><x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:creator>Test Author XMP</dc:creator></rdf:Description></rdf:RDF></x:xmpmeta><?xpacket end="w"?>`;

// A one-page PDF with every kind of metadata a word processor leaves: the information dictionary,
// an XMP stream on the document and on the page, and PieceInfo. Uncompressed, so the bytes can be searched.
const pdfWithMetadata = async (body = 'Software developer. Python, LangGraph.') => {
  const pdf = await PDFDocument.create({ updateMetadata: false });
  const page = pdf.addPage([400, 300]);
  page.drawText(body, { x: 20, y: 250, size: 10, font: await pdf.embedFont(StandardFonts.Helvetica) });
  pdf.setAuthor('Test Author');
  pdf.setCreator('Test Creator App');
  pdf.setProducer('Test Producer Lib');
  pdf.setTitle('Test Title');
  pdf.setSubject('Test Subject');
  pdf.setKeywords(['test-keyword']);
  const xmp = pdf.context.stream(XMP, { Type: 'Metadata', Subtype: 'XML' });
  pdf.catalog.set(PDFName.of('Metadata'), pdf.context.register(xmp));
  page.node.set(PDFName.of('Metadata'), pdf.context.register(pdf.context.stream(XMP, { Type: 'Metadata', Subtype: 'XML' })));
  page.node.set(PDFName.of('PieceInfo'), pdf.context.obj({ Illustrator: { Private: PDFString.of('Test Private') } }));
  return pdf.save({ useObjectStreams: false });
};

// A string as it may sit in the file: plain, or as pdf-lib writes the information dictionary (UTF-16BE, hex).
const forms = (s: string) => [s, `FEFF${[...s].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('')}`.toUpperCase()];
const contains = (b: Uint8Array, s: string) => forms(s).some((f) => Buffer.from(b).toString('latin1').toUpperCase().includes(f.toUpperCase()));

const SECRETS = ['Test Author', 'Test Creator App', 'Test Producer Lib', 'Test Title', 'Test Subject', 'test-keyword', 'Test Private', 'xmpmeta'];

describe('stripPdfMetadata', () => {
  it('a PDF with an author, creator, producer, XMP and private data comes out with none of them, and its text intact', async () => {
    const input = await pdfWithMetadata();
    for (const s of SECRETS) expect(contains(input, s), s).toBe(true);

    const out = await stripPdfMetadata(input);
    for (const s of SECRETS) expect(contains(out, s), s).toBe(false);
    const back = await PDFDocument.load(out, { updateMetadata: false });
    expect([back.getAuthor(), back.getCreator(), back.getProducer(), back.getTitle(), back.getKeywords()]).toEqual([undefined, undefined, undefined, undefined, undefined]);
    expect(back.catalog.get(PDFName.of('Metadata'))).toBeUndefined();
    const meta = await getMeta(new Uint8Array(out));
    expect(meta.metadata).toBeNull();
    expect(Object.keys(meta.info).filter((k) => ['Author', 'Creator', 'Producer', 'Title', 'Subject', 'Keywords', 'CreationDate', 'ModDate'].includes(k))).toEqual([]);
    expect(back.getPageCount()).toBe(1);
  });
});

describe('saveResume', () => {
  it('saves the stripped PDF at /resume.pdf, the same path every time', async () => {
    const res = await saveResume(dir, { dataBase64: b64(await pdfWithMetadata()) });
    expect(res).toMatchObject({ path: '/resume.pdf', pages: 1 });
    const saved = fs.readFileSync(path.join(dir, 'resume.pdf'));
    expect(contains(saved, 'Test Author')).toBe(false);
    const again = await saveResume(dir, { dataBase64: b64(await pdfWithMetadata('A newer résumé.')) });
    expect(again.path).toBe('/resume.pdf');
    expect(fs.readdirSync(dir)).toEqual(['resume.pdf']);
  });

  it('refuses a résumé with a phone number in its text, and saves nothing', async () => {
    const err = await rejects(saveResume(dir, { dataBase64: b64(await pdfWithMetadata('Call me on +91 98765 43210.')) }));
    expect(err.status).toBe(422);
    expect(err.message).toMatch(/résumé PDF: looks like a phone number/);
    expect(err.message).not.toMatch(/98765/);
    expect(fs.readdirSync(dir)).toEqual([]);
  });

  it('refuses what is not a PDF, a damaged PDF, a too-large file and bad base64', async () => {
    expect((await rejects(saveResume(dir, { dataBase64: b64(Buffer.from('<html>')) }))).message).toMatch(/not a PDF/);
    expect((await rejects(saveResume(dir, { dataBase64: b64(Buffer.from('%PDF-1.7 broken')) }))).message).toMatch(/could not be read/);
    expect((await rejects(saveResume(dir, { dataBase64: b64(Buffer.concat([Buffer.from('%PDF-'), Buffer.alloc(MAX_RESUME_BYTES)])) }))).status).toBe(413);
    expect((await rejects(saveResume(dir, { dataBase64: 'nope!' }))).status).toBe(400);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});
