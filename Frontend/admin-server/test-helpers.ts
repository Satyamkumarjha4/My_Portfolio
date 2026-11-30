// Temp git repos for the admin-server tests: a bare "origin" plus a working clone laid out
// like this repo (Frontend/src/content/*.json, Frontend/public/project_images/).
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32, 1)]);

export const fixtures = () => ({
  projects: [
    {
      id: 'p1',
      slug: 'car-price-prediction',
      title: 'Car Price Prediction',
      description: 'Predicts car prices.',
      techStack: ['Python'],
      tags: ['ML'],
      imageUrl: '/project_images/a.png',
      githubUrl: 'https://github.com/x/y',
      demoUrl: 'https://example.com',
      imageOnRight: false,
      sortOrder: 1,
      caseStudy: null,
    },
  ],
  techStacks: [{ id: 't1', name: 'Python', category: 'Languages', proficiency: 90, description: 'd', iconName: 'FaPython' }],
  timeline: [{ id: 'l1', title: 'B.Tech', date: '2022 - 2026', description: 'd', type: 'EDUCATION', remarks: null, startDate: '2022-01-01T00:00:00.000Z' }],
  achievements: [{ id: 'a1', title: 'Cert', date: '2024-01-01T00:00:00.000Z', overview: 'o', category: 'certification' }],
});

// Isolate every git call (ours and the code under test) from the developer's global config:
// no signing, no global hooks, a fixed identity.
export const isolateGit = (dir: string) => {
  const cfg = path.join(dir, 'gitconfig');
  fs.writeFileSync(
    cfg,
    '[user]\n\tname = Admin Test\n\temail = admin@test.invalid\n[init]\n\tdefaultBranch = main\n[commit]\n\tgpgsign = false\n[advice]\n\tdetachedHead = false\n'
  );
  const saved = { global: process.env.GIT_CONFIG_GLOBAL, nosystem: process.env.GIT_CONFIG_NOSYSTEM };
  process.env.GIT_CONFIG_GLOBAL = cfg;
  process.env.GIT_CONFIG_NOSYSTEM = '1';
  return () => {
    if (saved.global === undefined) delete process.env.GIT_CONFIG_GLOBAL;
    else process.env.GIT_CONFIG_GLOBAL = saved.global;
    if (saved.nosystem === undefined) delete process.env.GIT_CONFIG_NOSYSTEM;
    else process.env.GIT_CONFIG_NOSYSTEM = saved.nosystem;
  };
};

export const git = (cwd: string, ...args: string[]) =>
  execFileSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).trim();

const writeFile = (file: string, data: string | Buffer) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, data);
};

export interface Repos {
  root: string;
  remote: string;
  work: string;
  frontend: string;
  contentFile: (name: string) => string;
  // A second clone, e.g. to push a commit that makes `work` fall behind.
  otherClone: () => string;
  cleanup: () => void;
}

export const makeRepos = (): Repos => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-git-'));
  const restore = isolateGit(root);
  const remote = path.join(root, 'remote.git');
  git(root, 'init', '--bare', '-b', 'main', remote);
  // Hooks for the bare remote live in its own hooks dir regardless of any global hooksPath.
  git(remote, 'config', 'core.hooksPath', path.join(remote, 'hooks'));

  const seed = path.join(root, 'seed');
  git(root, 'init', '-b', 'main', seed);
  for (const [name, data] of Object.entries(fixtures())) {
    writeFile(path.join(seed, 'Frontend/src/content', `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
  }
  writeFile(path.join(seed, 'Frontend/public/project_images/a.png'), PNG);
  writeFile(path.join(seed, 'README.md'), '# test\n');
  writeFile(path.join(seed, 'notes.txt'), 'notes\n');
  git(seed, 'add', '-A');
  git(seed, 'commit', '-m', 'seed');
  git(seed, 'remote', 'add', 'origin', remote);
  git(seed, 'push', '-u', 'origin', 'main');

  const work = path.join(root, 'work');
  git(root, 'clone', remote, work);
  let clones = 0;
  return {
    root,
    remote,
    work,
    frontend: path.join(work, 'Frontend'),
    contentFile: (name) => path.join(work, 'Frontend/src/content', `${name}.json`),
    otherClone: () => {
      const dir = path.join(root, `other-${++clones}`);
      git(root, 'clone', remote, dir);
      return dir;
    },
    cleanup: () => {
      restore();
      fs.rmSync(root, { recursive: true, force: true });
    },
  };
};

export const writeIn = writeFile;
