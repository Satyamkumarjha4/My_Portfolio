import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  findChangedValues,
  inferCategory,
  inferIssuer,
  migrate,
  migrateAchievements,
  migrateProjects,
  SLUG_OVERRIDES,
} from './migrate-content-v2.mjs';

const project = (o = {}) => ({
  id: 'p1',
  title: 'Binge+ – Movie & Web Series Explorer',
  description: 'd',
  techStack: ['A'],
  tags: [],
  imageUrl: '/a.png',
  githubUrl: 'https://g.dev',
  demoUrl: 'https://d.dev',
  imageOnRight: true,
  sortOrder: 0,
  caseStudy: null,
  ...o,
});
const achievement = (o = {}) => ({ id: 'a1', title: 'T', date: '2024-01-01T00:00:00.000Z', overview: 'o', certificate: 'https://drive.google.com/x', ...o });

describe('migrateProjects', () => {
  it('adds a slug right after id and changes nothing else', () => {
    const [out] = migrateProjects([project()], {});
    expect(out.slug).toBe('binge-plus-movie-and-web-series-explorer');
    expect(Object.keys(out)).toEqual(['id', 'slug', 'title', 'description', 'techStack', 'tags', 'imageUrl', 'githubUrl', 'demoUrl', 'imageOnRight', 'sortOrder', 'caseStudy']);
    const { slug, ...rest } = out;
    expect(slug).toBeTruthy();
    expect(rest).toEqual(project());
  });

  it('never writes summary, readme, featured or status', () => {
    const [out] = migrateProjects([project()], {});
    for (const key of ['summary', 'readme', 'featured', 'status']) expect(out).not.toHaveProperty(key);
  });

  it('uses the overrides, keyed by id', () => {
    const [out] = migrateProjects([project({ id: 'x1' })], { x1: 'binge-plus' });
    expect(out.slug).toBe('binge-plus');
  });

  it('has the approved overrides for the five projects', () => {
    expect(Object.values(SLUG_OVERRIDES).sort()).toEqual(['binge-plus', 'car-price-predictor', 'contact-manager', 'movie-buddy', 'tic-tac-toe-ai']);
  });

  it('numbers colliding generated slugs -2, -3', () => {
    const out = migrateProjects([project({ id: 'a' }), project({ id: 'b' }), project({ id: 'c' })], {});
    expect(out.map((p) => p.slug)).toEqual([
      'binge-plus-movie-and-web-series-explorer',
      'binge-plus-movie-and-web-series-explorer-2',
      'binge-plus-movie-and-web-series-explorer-3',
    ]);
  });

  it('rejects an override that is already taken', () => {
    expect(() => migrateProjects([project({ id: 'a' }), project({ id: 'b' })], { a: 'same', b: 'same' })).toThrow(/already used/);
  });

  it('is idempotent: an existing slug is never rewritten', () => {
    const once = migrateProjects([project()], { p1: 'binge-plus' });
    const twice = migrateProjects(once, { p1: 'something-else' });
    expect(twice).toEqual(once);
  });
});

describe('migrateAchievements', () => {
  it('renames certificate to credentialUrl in place and adds issuer + category, leaving the title alone', () => {
    const [out] = migrateAchievements([achievement({ title: 'Machine Learning – Internshala Certification' })]);
    expect(out).toEqual({
      id: 'a1',
      title: 'Machine Learning – Internshala Certification',
      date: '2024-01-01T00:00:00.000Z',
      overview: 'o',
      issuer: 'Internshala',
      category: 'certification',
      credentialUrl: 'https://drive.google.com/x',
    });
    expect(Object.keys(out)).toEqual(['id', 'title', 'date', 'overview', 'issuer', 'category', 'credentialUrl']);
  });

  it('drops blank and null certificates', () => {
    const [blank] = migrateAchievements([achievement({ certificate: '' })]);
    const [nul] = migrateAchievements([achievement({ certificate: null })]);
    for (const out of [blank, nul]) {
      expect(out).not.toHaveProperty('certificate');
      expect(out).not.toHaveProperty('credentialUrl');
    }
  });

  it('never sets featured, image or credentialId', () => {
    const [out] = migrateAchievements([achievement()]);
    for (const key of ['featured', 'image', 'credentialId']) expect(out).not.toHaveProperty(key);
  });

  it('is idempotent', () => {
    const once = migrateAchievements([achievement({ title: 'X – NPTEL' }), achievement({ id: 'a2', certificate: '' })]);
    expect(migrateAchievements(once)).toEqual(once);
  });

  it('keeps an issuer or category that is already set', () => {
    const [out] = migrateAchievements([achievement({ title: 'X – NPTEL', issuer: 'IIT Madras', category: 'award' })]);
    expect(out).toMatchObject({ issuer: 'IIT Madras', category: 'award' });
  });
});

describe('issuer and category inference', () => {
  it.each([
    ['Web Development Training – Internshala', 'Internshala', 'certification'],
    ['Getting Started with Competitive Programming – NPTEL', 'NPTEL', 'certification'],
    ['Python for Data Science – NPTEL (Top 5% Toppers)', 'NPTEL', 'certification'],
    ['Top Performer – Internship & Job Preparation Training', undefined, 'award'],
    ['Inter-Zonal Captain – Netball (Delhi)', undefined, 'other'],
    ['CBSE State Championship – Badminton (2019)', 'CBSE', 'other'],
    ['Smart India Hackathon finalist', undefined, 'hackathon'],
  ])('%s', (title, issuer, category) => {
    expect(inferIssuer(title)).toBe(issuer);
    expect(inferCategory(title, issuer)).toBe(category);
  });
});

describe('findChangedValues (the "no existing value changed" proof)', () => {
  it('passes when only keys were added or renamed', () => {
    const before = [achievement()];
    const after = migrateAchievements(before);
    expect(findChangedValues(before, after, { renames: { certificate: 'credentialUrl' } }).problems).toEqual([]);
  });

  it('reports a changed, removed or missing value', () => {
    const before = [project()];
    expect(findChangedValues(before, [{ ...project(), title: 'Changed' }]).problems).toEqual(['[0] "title" changed: "Binge+ – Movie & Web Series Explorer" -> "Changed"']);
    const { demoUrl, ...without } = project();
    expect(demoUrl).toBeTruthy();
    expect(findChangedValues(before, [without]).problems).toEqual(['[0] "demoUrl" was removed']);
    expect(findChangedValues(before, []).problems[0]).toMatch(/record count 1 -> 0/);
  });

  it('only lets droppable values disappear', () => {
    const droppable = (key, v) => key === 'certificate' && v === '';
    expect(findChangedValues([achievement({ certificate: '' })], [{ id: 'a1', title: 'T', date: '2024-01-01T00:00:00.000Z', overview: 'o' }], { droppable }).problems).toEqual([]);
    expect(findChangedValues([achievement()], [{ id: 'a1', title: 'T', date: '2024-01-01T00:00:00.000Z', overview: 'o' }], { droppable }).problems).toEqual(['[0] "certificate" was removed']);
  });
});

describe('migrate (files)', () => {
  const dirs = [];
  afterEach(() => {
    while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
  });
  const setup = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'migrate-'));
    dirs.push(dir);
    const write = (name, data) => fs.writeFileSync(path.join(dir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
    write('projects', [project({ id: '0284fd78-516a-40a6-a2bd-ea8bf3733b24' })]);
    write('achievements', [achievement({ title: 'AI – NPTEL' }), achievement({ id: 'a2', title: 'Sport', certificate: '' })]);
    return dir;
  };
  const read = (dir, name) => fs.readFileSync(path.join(dir, `${name}.json`), 'utf8');

  it('a dry run writes nothing', () => {
    const dir = setup();
    const before = [read(dir, 'projects'), read(dir, 'achievements')];
    const results = migrate({ contentDir: dir, write: false, log: () => {} });
    expect(results.every((r) => r.changed)).toBe(true);
    expect([read(dir, 'projects'), read(dir, 'achievements')]).toEqual(before);
  });

  it('writes in the canonical format, and a second run changes nothing', () => {
    const dir = setup();
    migrate({ contentDir: dir, write: true, log: () => {} });
    const projects = JSON.parse(read(dir, 'projects'));
    expect(projects[0].slug).toBe('binge-plus');
    expect(read(dir, 'projects')).toBe(`${JSON.stringify(projects, null, 2)}\n`);
    const after = [read(dir, 'projects'), read(dir, 'achievements')];
    const again = migrate({ contentDir: dir, write: true, log: () => {} });
    expect(again.every((r) => !r.changed)).toBe(true);
    expect([read(dir, 'projects'), read(dir, 'achievements')]).toEqual(after);
  });
});
