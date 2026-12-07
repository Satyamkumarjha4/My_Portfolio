import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { validateContent } from './validate-content.mjs';

const root = path.resolve(import.meta.dirname, '..');
const tmpDirs = [];
afterEach(() => {
  while (tmpDirs.length) fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
});

// The real site record, its photos pointing at the fixture's one image.
const siteRecord = () => {
  const [site] = JSON.parse(fs.readFileSync(path.join(root, 'src/content/site.json'), 'utf8'));
  return {
    ...site,
    photos: site.photos.map((p) => ({ ...p, src: '/imgs/a.png', small: '/imgs/a.png' })),
    terminus: { ...site.terminus, photo: { ...site.terminus.photo, src: '/imgs/a.png', small: '/imgs/a.png' } },
  };
};

// A throwaway content dir + public dir with one valid record per file.
const fixture = (overrides = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'content-'));
  tmpDirs.push(dir);
  const contentDir = path.join(dir, 'content');
  const publicDir = path.join(dir, 'public');
  fs.mkdirSync(contentDir);
  fs.mkdirSync(path.join(publicDir, 'imgs'), { recursive: true });
  fs.writeFileSync(path.join(publicDir, 'imgs/a.png'), 'x');

  const files = {
    projects: [
      { id: 'p1', slug: 'p-one', title: 'P', description: 'd', techStack: ['A'], tags: [], imageUrl: '/imgs/a.png', githubUrl: 'https://x.dev', demoUrl: 'https://x.dev', sortOrder: 1, tier: 'major', caseStatus: 'solved' },
    ],
    techStacks: [{ id: 't1', name: 'Py', category: 'Languages', proficiency: 90, description: 'd', iconName: 'FaPython' }],
    timeline: [{ id: 'l1', title: 'T', date: '2022', description: 'd', type: 'EDUCATION', remarks: null, startDate: '2022-01-01T00:00:00.000Z' }],
    achievements: [{ id: 'a1', title: 'A', date: '2024-01-01T00:00:00.000Z', overview: 'o', category: 'certification' }],
    work: [],
    site: [siteRecord()],
    ...overrides,
  };
  for (const [name, data] of Object.entries(files)) {
    fs.writeFileSync(path.join(contentDir, `${name}.json`), typeof data === 'string' ? data : JSON.stringify(data));
  }
  return { contentDir, publicDir };
};

describe('validateContent', () => {
  it('accepts the real content files in the repo', async () => {
    const { errors, counts } = await validateContent({ contentDir: path.join(root, 'src/content'), publicDir: path.join(root, 'public') });
    expect(errors).toEqual([]);
    expect(Object.keys(counts).sort()).toEqual(['achievements', 'projects', 'site', 'techStacks', 'timeline', 'work']);
  });

  it('accepts a valid fixture', async () => {
    expect((await validateContent(fixture())).errors).toEqual([]);
  });

  it('reports schema violations with the file and field path', async () => {
    const { contentDir, publicDir } = fixture({
      techStacks: [{ id: 't1', name: 'Py', category: 'Nope', proficiency: 500, description: 'd', iconName: 'x' }],
    });
    const { errors } = await validateContent({ contentDir, publicDir });
    expect(errors.some((e) => e.startsWith('techStacks.json: [0].category'))).toBe(true);
    expect(errors.some((e) => e.startsWith('techStacks.json: [0].proficiency'))).toBe(true);
  });

  it('rejects unknown keys (typos) instead of silently dropping them', async () => {
    const base = fixture();
    const project = JSON.parse(fs.readFileSync(path.join(base.contentDir, 'projects.json'), 'utf8'));
    project[0].titel = 'typo';
    fs.writeFileSync(path.join(base.contentDir, 'projects.json'), JSON.stringify(project));
    const { errors } = await validateContent(base);
    expect(errors.join('\n')).toMatch(/projects\.json.*titel|Unrecognized key/i);
  });

  it('reports duplicate ids', async () => {
    const base = fixture();
    const [p] = JSON.parse(fs.readFileSync(path.join(base.contentDir, 'projects.json'), 'utf8'));
    fs.writeFileSync(path.join(base.contentDir, 'projects.json'), JSON.stringify([p, { ...p, slug: 'p-two', title: 'Other' }]));
    const { errors } = await validateContent(base);
    expect(errors).toEqual(['projects.json: [1]: duplicate id "p1" (also at [0])']);
  });

  it('reports a /path image that is missing from public/, but allows external URLs', async () => {
    const base = fixture();
    const [p] = JSON.parse(fs.readFileSync(path.join(base.contentDir, 'projects.json'), 'utf8'));
    fs.writeFileSync(
      path.join(base.contentDir, 'projects.json'),
      JSON.stringify([{ ...p, imageUrl: '/imgs/missing.png' }, { ...p, id: 'p2', slug: 'p-two', imageUrl: 'https://cdn.example/x.png' }])
    );
    const { errors } = await validateContent(base);
    expect(errors).toEqual(['projects.json: [0].imageUrl: "/imgs/missing.png" does not exist in public/']);
  });

  it('does not let a path escape public/', async () => {
    const base = fixture();
    fs.writeFileSync(path.join(base.contentDir, 'secret.txt'), 'x');
    const [p] = JSON.parse(fs.readFileSync(path.join(base.contentDir, 'projects.json'), 'utf8'));
    fs.writeFileSync(path.join(base.contentDir, 'projects.json'), JSON.stringify([{ ...p, imageUrl: '/../content/secret.txt' }]));
    const { errors } = await validateContent(base);
    expect(errors).toHaveLength(1);
  });

  describe('schema v2', () => {
    // Writes `projects`/`achievements` built from the fixture's first record, then validates.
    const check = async (mutate, file = 'projects') => {
      const base = fixture();
      const target = path.join(base.contentDir, `${file}.json`);
      const records = JSON.parse(fs.readFileSync(target, 'utf8'));
      fs.writeFileSync(target, JSON.stringify(mutate(records)));
      return (await validateContent(base)).errors;
    };

    it('requires a well-formed slug', async () => {
      expect((await check(([p]) => [{ ...p, slug: undefined }])).join('\n')).toMatch(/projects\.json: \[0\]\.slug/);
      for (const slug of ['Has Caps', 'a--b', '-lead', 'trail-', 'ab', 'x'.repeat(61)]) {
        expect((await check(([p]) => [{ ...p, slug }])).join('\n')).toMatch(/\.slug/);
      }
      expect(await check(([p]) => [{ ...p, slug: 'tic-tac-toe-ai' }])).toEqual([]);
    });

    it('reports a duplicate slug like a duplicate id', async () => {
      const errors = await check(([p]) => [p, { ...p, id: 'p2' }]);
      expect(errors).toEqual(['projects.json: [1].slug: duplicate slug "p-one" (also at [0])']);
    });

    it('treats summary and demoUrl as optional, and limits summary to 160 characters', async () => {
      expect(await check(([p]) => [{ id: p.id, slug: p.slug, title: p.title, description: p.description, techStack: [], tags: [], imageUrl: p.imageUrl, githubUrl: p.githubUrl, tier: p.tier, caseStatus: p.caseStatus }])).toEqual([]);
      expect(await check(([p]) => [{ ...p, demoUrl: null, summary: 'x'.repeat(160) }])).toEqual([]);
      expect((await check(([p]) => [{ ...p, summary: 'x'.repeat(161) }])).join('\n')).toMatch(/\.summary/);
    });

    it('rejects the removed imageOnRight and caseStudy fields', async () => {
      expect((await check(([p]) => [{ ...p, imageOnRight: true }])).join('\n')).toMatch(/imageOnRight/);
      expect((await check(([p]) => [{ ...p, caseStudy: null }])).join('\n')).toMatch(/caseStudy/);
    });

    it('checks the readme shape', async () => {
      expect(await check(([p]) => [{ ...p, readme: false }])).toEqual([]);
      expect(await check(([p]) => [{ ...p, readme: { repo: 'owner/repo', path: 'apps/web', ref: 'main' } }])).toEqual([]);
      expect((await check(([p]) => [{ ...p, readme: true }])).length).toBeGreaterThan(0);
      expect((await check(([p]) => [{ ...p, readme: { repo: 'not a repo' } }])).join('\n')).toMatch(/readme/);
      expect((await check(([p]) => [{ ...p, readme: { repo: 'a/b', extra: 1 } }])).length).toBeGreaterThan(0);
    });

    it('checks nested images: screenshots[].src and architectureImage.src must exist in public/', async () => {
      expect(
        await check(([p]) => [{ ...p, architectureImage: { src: '/imgs/a.png', alt: 'diagram' }, screenshots: [{ src: '/imgs/a.png', alt: 'one' }, { src: 'https://cdn.example/x.png', alt: 'two' }] }])
      ).toEqual([]);
      expect(
        await check(([p]) => [{ ...p, architectureImage: { src: '/imgs/gone.png', alt: 'd' }, screenshots: [{ src: '/imgs/a.png', alt: 'one' }, { src: '/imgs/missing.png', alt: 'two' }] }])
      ).toEqual([
        'projects.json: [0].architectureImage.src: "/imgs/gone.png" does not exist in public/',
        'projects.json: [0].screenshots[1].src: "/imgs/missing.png" does not exist in public/',
      ]);
    });

    it('requires alt text on screenshots', async () => {
      expect((await check(([p]) => [{ ...p, screenshots: [{ src: '/imgs/a.png' }] }])).join('\n')).toMatch(/screenshots\[0\]\.alt/);
    });

    it('limits the list fields', async () => {
      const nine = Array.from({ length: 9 }, (_, i) => `feature ${i}`);
      expect((await check(([p]) => [{ ...p, highlights: nine }])).join('\n')).toMatch(/highlights/);
      const seven = Array.from({ length: 7 }, (_, i) => ({ value: `${i}`, label: 'l' }));
      expect((await check(([p]) => [{ ...p, metrics: seven }])).join('\n')).toMatch(/metrics/);
    });

    it('validates the status and type enums', async () => {
      expect(await check(([p]) => [{ ...p, status: 'live', projectType: 'hackathon' }])).toEqual([]);
      expect((await check(([p]) => [{ ...p, status: 'done' }])).join('\n')).toMatch(/status/);
    });

    it('achievements: requires a category, renames certificate to credentialUrl, checks /path files', async () => {
      const ok = { id: 'a1', title: 'A', date: '2024-01-01T00:00:00.000Z', overview: 'o', category: 'award' };
      expect(await check(() => [{ ...ok, issuer: 'NPTEL', credentialUrl: 'https://drive.google.com/x', credentialId: '123', featured: true, image: '/imgs/a.png' }], 'achievements')).toEqual([]);
      expect((await check(() => [{ ...ok, category: undefined }], 'achievements')).join('\n')).toMatch(/category/);
      expect((await check(() => [{ ...ok, category: 'sport' }], 'achievements')).join('\n')).toMatch(/category/);
      expect((await check(() => [{ ...ok, certificate: 'https://x.dev' }], 'achievements')).join('\n')).toMatch(/certificate/);
      expect(await check(() => [{ ...ok, credentialUrl: '' }], 'achievements')).not.toEqual([]); // blank values are dropped, not stored
      expect(await check(() => [{ ...ok, credentialUrl: '/imgs/gone.pdf', image: '/imgs/gone.webp' }], 'achievements')).toEqual([
        'achievements.json: [0].image: "/imgs/gone.webp" does not exist in public/',
        'achievements.json: [0].credentialUrl: "/imgs/gone.pdf" does not exist in public/',
      ]);
    });
  });

  it('reports missing files and invalid JSON', async () => {
    const base = fixture({ timeline: '{ not json' });
    fs.rmSync(path.join(base.contentDir, 'achievements.json'));
    const { errors } = await validateContent(base);
    expect(errors).toContain('achievements.json: file not found');
    expect(errors.some((e) => e.startsWith('timeline.json: invalid JSON'))).toBe(true);
  });
});

describe('site.json (the home page’s words, photos, contact details and résumé link)', () => {
  const errorsWith = async (change) => {
    const site = siteRecord();
    change(site);
    return (await validateContent(fixture({ site: [site] }))).errors;
  };

  it('fails on a placeholder (".", "-", "…", "—", spaces) in any text field, required or optional, and names the field', async () => {
    const message = 'Leave this empty instead of typing a placeholder.';
    for (const v of ['.', '-', '…', '—', '  ']) {
      expect(await errorsWith((s) => (s.footer = { credit: v }))).toEqual([`site.json: [0].footer.credit: ${message}`]);
      expect(await errorsWith((s) => (s.terminus.headline = v))).toEqual([`site.json: [0].terminus.headline: ${message}`]);
    }
    expect(await errorsWith((s) => s.terminus.workOn.push('.'))).toEqual([`site.json: [0].terminus.workOn[${siteRecord().terminus.workOn.length}]: ${message}`]);
  });

  it('accepts the colophon’s credit and stack left out (they are optional)', async () => {
    expect(await errorsWith((s) => (s.footer = {}))).toEqual([]);
    expect(await errorsWith((s) => (s.footer = { credit: 'Built by Satyam', stack: 'React, Vite' }))).toEqual([]);
  });

  it('requires alt text for every photo, the hero’s and the terminus’s', async () => {
    expect(await errorsWith((s) => (s.photos[1].alt = ' '))).toEqual([expect.stringMatching(/^site\.json: \[0\]\.photos\[1\]\.alt/)]);
    expect(await errorsWith((s) => delete s.terminus.photo.alt)).toEqual([expect.stringMatching(/^site\.json: \[0\]\.terminus\.photo\.alt/)]);
  });

  it('reports a photo or a résumé file missing from public/, and allows a résumé link', async () => {
    expect(await errorsWith((s) => (s.photos[0].small = '/photos/gone.webp'))).toEqual(['site.json: [0].photos[0].small: "/photos/gone.webp" does not exist in public/']);
    expect(await errorsWith((s) => (s.resumeUrl = '/resume.pdf'))).toEqual(['site.json: [0].resumeUrl: "/resume.pdf" does not exist in public/']);
    expect(await errorsWith((s) => (s.resumeUrl = 'https://example.com/cv'))).toEqual([]);
  });

  it('has no phone field: an unknown key is refused', async () => {
    expect((await errorsWith((s) => (s.phone = 'x'))).join('\n')).toMatch(/site\.json: \[0\].*phone|Unrecognized key/);
  });

  it('checks the email, the month, the colours and the photo position', async () => {
    expect((await errorsWith((s) => (s.email = 'not-an-email'))).join()).toMatch(/\.email/);
    expect((await errorsWith((s) => (s.asOf = '2026-13'))).join()).toMatch(/\.asOf/);
    expect((await errorsWith((s) => (s.terminus.photo.edge = 'navy'))).join()).toMatch(/terminus\.photo\.edge/);
    expect((await errorsWith((s) => (s.terminus.photo.position = 'url(x)'))).join()).toMatch(/terminus\.photo\.position/);
  });

  it('holds exactly one record, with the id "site", and at least one hero photo', async () => {
    expect((await validateContent(fixture({ site: [siteRecord(), siteRecord()] }))).errors.join()).toMatch(/site\.json/);
    expect((await errorsWith((s) => (s.id = 'other'))).join()).toMatch(/\.id/);
    expect((await errorsWith((s) => (s.photos = []))).join()).toMatch(/\.photos/);
  });
});
