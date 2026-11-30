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
      { id: 'p1', title: 'P', description: 'd', techStack: ['A'], tags: [], imageUrl: '/imgs/a.png', githubUrl: 'https://x.dev', demoUrl: 'https://x.dev', imageOnRight: false, sortOrder: 1, caseStudy: null },
    ],
    techStacks: [{ id: 't1', name: 'Py', category: 'Languages', proficiency: 90, description: 'd', iconName: 'FaPython' }],
    timeline: [{ id: 'l1', title: 'T', date: '2022', description: 'd', type: 'EDUCATION', remarks: null, startDate: '2022-01-01T00:00:00.000Z' }],
    achievements: [{ id: 'a1', title: 'A', date: '2024-01-01T00:00:00.000Z', overview: 'o', certificate: null }],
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
    expect(Object.keys(counts).sort()).toEqual(['achievements', 'projects', 'techStacks', 'timeline']);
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
    fs.writeFileSync(path.join(base.contentDir, 'projects.json'), JSON.stringify([p, { ...p, title: 'Other' }]));
    const { errors } = await validateContent(base);
    expect(errors).toEqual(['projects.json: [1]: duplicate id "p1" (also at [0])']);
  });

  it('reports a /path image that is missing from public/, but allows external URLs', async () => {
    const base = fixture();
    const [p] = JSON.parse(fs.readFileSync(path.join(base.contentDir, 'projects.json'), 'utf8'));
    fs.writeFileSync(
      path.join(base.contentDir, 'projects.json'),
      JSON.stringify([{ ...p, imageUrl: '/imgs/missing.png' }, { ...p, id: 'p2', imageUrl: 'https://cdn.example/x.png' }])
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

  it('reports missing files and invalid JSON', async () => {
    const base = fixture({ timeline: '{ not json' });
    fs.rmSync(path.join(base.contentDir, 'achievements.json'));
    const { errors } = await validateContent(base);
    expect(errors).toContain('achievements.json: file not found');
    expect(errors.some((e) => e.startsWith('timeline.json: invalid JSON'))).toBe(true);
  });
});
