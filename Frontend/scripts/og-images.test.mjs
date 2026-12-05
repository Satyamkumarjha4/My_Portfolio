// @vitest-environment node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cardsToMake, fileCard, homeCard, renderCard, writeShareImages } from './og-images.mjs';
import { shareImage } from '../src/content/meta.ts';

// A PNG's size, from its IHDR chunk.
const pngSize = (buf) => ({ signature: buf.subarray(1, 4).toString(), width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) });

describe('the share cards', () => {
  it('are 1200x630 PNGs', async () => {
    for (const element of [homeCard(), fileCard({ code: 'P-10', title: 'A title', tagline: 'A tagline.', status: 'active' })]) {
      expect(pngSize(await renderCard(element))).toEqual({ signature: 'PNG', width: 1200, height: 630 });
    }
  });

  it('exist for the home page and every case file, one file per route', () => {
    const cards = cardsToMake();
    expect(cards[0].path).toBe('/');
    expect(cards.length).toBeGreaterThan(40);
    expect(new Set(cards.map((c) => shareImage(c.path))).size).toBe(cards.length);
    for (const p of ['/projects/socra', '/work/astro', '/work/astro/gateway', '/file/now']) expect(cards.map((c) => c.path)).toContain(p);
  });

  it('carry the file code, title and stamp of a case file', () => {
    const json = JSON.stringify(fileCard({ code: 'P-10', title: 'Socra', tagline: 'A tutor.', status: 'active' }));
    for (const text of ['P-10 · Socra', 'FILE NO. P-10', 'Socra', 'A tutor.', 'ACTIVE INVESTIGATION']) expect(json).toContain(text);
  });

  it('are written under og/, mirroring the routes', async () => {
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'og-'));
    const count = await writeShareImages(out);
    expect(count).toBe(cardsToMake().length);
    expect(fs.existsSync(path.join(out, 'og/home.png'))).toBe(true);
    expect(fs.existsSync(path.join(out, 'og/projects/socra.png'))).toBe(true);
    expect(fs.existsSync(path.join(out, 'og/work/astro/gateway.png'))).toBe(true);
    fs.rmSync(out, { recursive: true });
  }, 60_000);
});
