// @vitest-environment node
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyChange, hashOf, normalizeItem, serialize, writeAtomic, type FsOps } from './content-store.ts';

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'store-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const errno = (code: string) => Object.assign(new Error(code), { code });
const ops = (rename: FsOps['rename']): FsOps => ({ writeFile: fsp.writeFile, rename, rm: fsp.rm });

describe('writeAtomic', () => {
  it('writes the file and leaves no temp file behind', async () => {
    const file = path.join(dir, 'a.json');
    await writeAtomic(file, 'one');
    await writeAtomic(file, 'two');
    expect(fs.readFileSync(file, 'utf8')).toBe('two');
    expect(fs.readdirSync(dir)).toEqual(['a.json']);
  });

  it.each(['EPERM', 'EBUSY'])('retries a %s rename and then succeeds', async (code) => {
    const file = path.join(dir, 'a.json');
    const rename = vi.fn().mockRejectedValueOnce(errno(code)).mockRejectedValueOnce(errno(code)).mockImplementation(fsp.rename);
    await writeAtomic(file, 'data', ops(rename), 3, 1);
    expect(rename).toHaveBeenCalledTimes(3);
    expect(fs.readFileSync(file, 'utf8')).toBe('data');
    expect(fs.readdirSync(dir)).toEqual(['a.json']);
  });

  it('gives up after 3 attempts, rethrows, and removes the temp file', async () => {
    const file = path.join(dir, 'a.json');
    fs.writeFileSync(file, 'original');
    const rename = vi.fn().mockRejectedValue(errno('EBUSY'));
    await expect(writeAtomic(file, 'new', ops(rename), 3, 1)).rejects.toMatchObject({ code: 'EBUSY' });
    expect(rename).toHaveBeenCalledTimes(3);
    expect(fs.readFileSync(file, 'utf8')).toBe('original');
    expect(fs.readdirSync(dir)).toEqual(['a.json']);
  });

  it('does not retry other errors', async () => {
    const rename = vi.fn().mockRejectedValue(errno('ENOENT'));
    await expect(writeAtomic(path.join(dir, 'a.json'), 'x', ops(rename), 3, 1)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(rename).toHaveBeenCalledTimes(1);
  });
});

describe('normalizeItem / applyChange', () => {
  const project = { id: 'p1', slug: 'car', title: 'T', description: 'd', techStack: [], tags: [], imageUrl: '/a.png', githubUrl: 'https://g.dev', demoUrl: 'https://d.dev', imageOnRight: true, sortOrder: 2, caseStudy: null };

  it('orders fields like the schema and forces the id', () => {
    const out = normalizeItem('projects', { slug: 'tee', title: 'T', id: 'evil', imageOnRight: true, description: 'd' }, 'p9');
    expect(Object.keys(out)).toEqual(['id', 'slug', 'title', 'description', 'imageOnRight']);
    expect(out.id).toBe('p9');
  });

  it('derives an empty timeline startDate from the label (null when there is no year)', () => {
    expect(normalizeItem('timeline', { title: 't', date: 'Aug 2024', startDate: '' }, 'x').startDate).toBe('2024-01-01T00:00:00.000Z');
    expect(normalizeItem('timeline', { title: 't', date: 'Summer', startDate: null }, 'x').startDate).toBeNull();
    expect(normalizeItem('timeline', { title: 't', date: 'Aug 2024', startDate: '2020-05-05' }, 'x').startDate).toBe('2020-05-05');
  });

  it('create appends with a generated id; update replaces in place; delete removes', () => {
    const created = applyChange('projects', [project], { action: 'create', item: { ...project, id: 'ignored', title: 'New' } }, () => 'new-id');
    expect(created.next.map((x) => x.id)).toEqual(['p1', 'new-id']);
    const updated = applyChange('projects', [project], { action: 'update', item: { ...project, title: 'Changed' } });
    expect(updated.before?.title).toBe('T');
    expect(updated.after?.title).toBe('Changed');
    expect(applyChange('projects', [project], { action: 'delete', id: 'p1' }).next).toEqual([]);
  });

  it('404s for an unknown id and never mutates its input', () => {
    const items = [project];
    expect(() => applyChange('projects', items, { action: 'delete', id: 'nope' })).toThrow(/No projects item/);
    applyChange('projects', items, { action: 'update', item: { ...project, title: 'X' } });
    expect(items[0].title).toBe('T');
  });
});

describe('normalizeItem: blank optional fields and slugs', () => {
  const base = { slug: 'car', title: 'T', description: 'd', techStack: [], tags: [], imageUrl: '/a.png', githubUrl: 'https://g.dev' };

  it("drops blank optional fields ('', [], null, undefined) but keeps required empty lists", () => {
    const out = normalizeItem(
      'projects',
      { ...base, summary: '  ', demoUrl: '', role: null, highlights: [], screenshots: [], readme: undefined, status: '', featured: undefined },
      'p1'
    );
    expect(out).toEqual({ id: 'p1', ...base });
    expect(out.techStack).toEqual([]);
  });

  it('keeps meaningful falsy values: readme false, featured false, sortOrder 0, caseStudy null', () => {
    const out = normalizeItem('projects', { ...base, readme: false, featured: false, sortOrder: 0, caseStudy: null, imageOnRight: false }, 'p1');
    expect(out).toMatchObject({ readme: false, featured: false, sortOrder: 0, caseStudy: null, imageOnRight: false });
  });

  it('drops blank keys inside list items (an empty caption is not stored)', () => {
    const out = normalizeItem(
      'projects',
      { ...base, screenshots: [{ src: '/a.png', alt: 'a', caption: '' }], readme: { repo: 'o/r', path: '', ref: ' ' }, metrics: [{ value: '1', label: 'x', context: '' }] },
      'p1'
    );
    expect(out.screenshots).toEqual([{ src: '/a.png', alt: 'a' }]);
    expect(out.readme).toEqual({ repo: 'o/r' });
    expect(out.metrics).toEqual([{ value: '1', label: 'x' }]);
  });

  it('writes new fields in schema order, after the keys that already existed', () => {
    const out = normalizeItem('projects', { caseStudy: null, role: 'Dev', title: 'T', slug: 'car', summary: 's' }, 'p1');
    expect(Object.keys(out)).toEqual(['id', 'slug', 'title', 'summary', 'role', 'caseStudy']);
  });

  it('fills a blank slug from the title on create, avoiding the other projects slugs', () => {
    const items = [{ id: 'p1', slug: 'car-price-app', title: 'x' }];
    const created = applyChange('projects', items, { action: 'create', item: { ...base, slug: '', title: 'Car Price App' } }, () => 'n1');
    expect(created.after?.slug).toBe('car-price-app-2');
    expect(Object.keys(created.after ?? {}).slice(0, 3)).toEqual(['id', 'slug', 'title']);
    const free = applyChange('projects', items, { action: 'create', item: { ...base, slug: undefined, title: 'Movie Buddy – Engine' } }, () => 'n2');
    expect(free.after?.slug).toBe('movie-buddy-engine');
  });

  it('keeps a slug that was given, and does not touch other content files', () => {
    expect(normalizeItem('projects', { ...base, slug: 'my-slug' }, 'p1', []).slug).toBe('my-slug');
    expect(normalizeItem('techStacks', { name: 'Py', title: '' }, 'x')).not.toHaveProperty('slug');
  });

  it('achievements: drops a blank credentialUrl / issuer', () => {
    const out = normalizeItem('achievements', { title: 'A', date: '2024-01-01', overview: 'o', category: 'award', issuer: '', credentialUrl: '', image: '' }, 'a1');
    expect(out).toEqual({ id: 'a1', title: 'A', date: '2024-01-01', overview: 'o', category: 'award' });
  });
});

describe('helpers', () => {
  it('serialize is 2-space JSON with a trailing newline; hashOf is stable', () => {
    expect(serialize([{ a: 1 }])).toBe('[\n  {\n    "a": 1\n  }\n]\n');
    expect(hashOf('x')).toBe(hashOf(Buffer.from('x')));
  });
});
