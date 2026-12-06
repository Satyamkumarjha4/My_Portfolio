// @vitest-environment node
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resolveConfig } from './config.ts';
import { AdminError } from './errors.ts';
import { createGit, GitCommandError, type GitRunner } from './git.ts';
import { createAdmin, type Admin } from './publish.ts';
import { git, makeRepos, PNG, writeIn, type Repos } from './test-helpers.ts';

let repos: Repos;
beforeEach(() => {
  repos = makeRepos();
});
afterEach(() => repos.cleanup());

const adminFor = async (wrap?: (real: GitRunner) => GitRunner): Promise<Admin> => {
  const real = createGit(repos.work);
  const cfg = await resolveConfig({ frontendDir: repos.frontend, git: wrap ? wrap(real) : real });
  return createAdmin(cfg, { watchDeploys: false });
};

const remoteHead = () => git(repos.root, 'ls-remote', repos.remote, 'refs/heads/main').split(/\s/)[0];
const head = () => git(repos.work, 'rev-parse', 'HEAD');
const readJson = (name: string) => JSON.parse(fs.readFileSync(repos.contentFile(name), 'utf8'));
const rejection = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (err) {
    return err as AdminError;
  }
  throw new Error('expected a rejection');
};

// A valid "update the project title" request against the current file.
const titleUpdate = async (admin: Admin, title = 'Car Price Predictor') => {
  const { items, baseHash } = await admin.read('projects');
  return { action: 'update' as const, item: { ...items[0], title }, message: `content(projects): update '${title}'`, baseHash };
};

describe('publish: happy path', () => {
  it('writes the file, commits only it with the trailer, pushes, and returns the sha', async () => {
    const admin = await adminFor();
    const result = await admin.publish('projects', await titleUpdate(admin));

    expect(result.sha).toMatch(/^[0-9a-f]{40}$/);
    expect(remoteHead()).toBe(result.sha);
    expect(head()).toBe(result.sha);
    expect(readJson('projects')[0].title).toBe('Car Price Predictor');
    expect(git(repos.work, 'show', '--name-only', '--format=', 'HEAD')).toBe('Frontend/src/content/projects.json');
    const body = git(repos.work, 'log', '-1', '--format=%B');
    expect(body).toContain("content(projects): update 'Car Price Predictor'");
    expect(body).toContain('Admin-Publish: projects/p1');
    expect(admin.getLastPublish()).toMatchObject({ ok: true, sha: result.sha, kind: 'publish' });
  });

  it('keeps the file byte-identical except for the change (stable formatting, key order)', async () => {
    const admin = await adminFor();
    const before = fs.readFileSync(repos.contentFile('projects'), 'utf8');
    await admin.publish('projects', await titleUpdate(admin));
    const after = fs.readFileSync(repos.contentFile('projects'), 'utf8');
    expect(after).toBe(before.replace('"Car Price Prediction"', '"Car Price Predictor"'));
  });

  it('creates items with a random UUID and derives an empty timeline startDate from the label', async () => {
    const admin = await adminFor();
    const { baseHash } = await admin.read('timeline');
    await admin.publish('timeline', {
      action: 'create',
      item: { id: 'ignored', title: 'Intern', date: 'Summer 2025', description: 'd', type: 'WORK', remarks: null, startDate: '' },
      message: 'content(timeline): add Intern',
      baseHash,
    });
    const created = readJson('timeline')[1];
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(created.startDate).toBe('2025-01-01T00:00:00.000Z');
  });

  it('deletes one item', async () => {
    const admin = await adminFor();
    const { baseHash } = await admin.read('techStacks');
    await admin.publish('techStacks', { action: 'delete', id: 't1', message: 'content(techStacks): remove Python', baseHash });
    expect(readJson('techStacks')).toEqual([]);
    expect(remoteHead()).toBe(head());
  });

  it('commits a new image the item points at, together with the content file', async () => {
    const admin = await adminFor();
    writeIn(path.join(repos.frontend, 'public/project_images/new.png'), PNG);
    const { items, baseHash } = await admin.read('projects');
    const result = await admin.publish('projects', {
      action: 'update',
      item: { ...items[0], imageUrl: '/project_images/new.png' },
      message: 'content(projects): new image',
      baseHash,
    });
    expect(git(repos.work, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort()).toEqual([
      'Frontend/public/project_images/new.png',
      'Frontend/src/content/projects.json',
    ]);
    expect(remoteHead()).toBe(result.sha);
  });
});

describe('publish: nested images', () => {
  it('commits new screenshots and the architecture figure with the project (each file once)', async () => {
    const admin = await adminFor();
    for (const f of ['shot1.png', 'shot2.png', 'arch.png']) writeIn(path.join(repos.frontend, 'public/project_images', f), PNG);
    const { items, baseHash } = await admin.read('projects');
    const result = await admin.publish('projects', {
      action: 'update',
      item: {
        ...items[0],
        architectureImage: { src: '/project_images/arch.png', alt: 'Architecture' },
        screenshots: [
          { src: '/project_images/shot1.png', alt: 'One' },
          { src: '/project_images/shot2.png', alt: 'Two', caption: 'Second' },
          { src: '/project_images/shot1.png', alt: 'One again' }, // same file twice
          { src: 'https://cdn.example/remote.png', alt: 'Remote' }, // external: nothing to commit
        ],
      },
      message: 'content(projects): media',
      baseHash,
    });
    expect(result.paths.sort()).toEqual([
      'Frontend/public/project_images/arch.png',
      'Frontend/public/project_images/shot1.png',
      'Frontend/public/project_images/shot2.png',
      'Frontend/src/content/projects.json',
    ]);
    expect(git(repos.work, 'show', '--name-only', '--format=', 'HEAD').split('\n').sort()).toEqual(result.paths.sort());
    expect(git(repos.work, 'status', '--porcelain')).toBe('');
    expect(remoteHead()).toBe(result.sha);
  });

  it('does not re-commit images that are already tracked and unchanged', async () => {
    const admin = await adminFor();
    const { items, baseHash } = await admin.read('projects');
    const result = await admin.publish('projects', {
      action: 'update',
      item: { ...items[0], screenshots: [{ src: '/project_images/a.png', alt: 'Existing file' }] },
      message: 'content(projects): reuse a.png',
      baseHash,
    });
    expect(result.paths).toEqual(['Frontend/src/content/projects.json']);
  });

  it('refuses a nested image that does not exist, naming the field, and writes nothing', async () => {
    const admin = await adminFor();
    const before = fs.readFileSync(repos.contentFile('projects'), 'utf8');
    const { items, baseHash } = await admin.read('projects');
    const err = await rejection(
      admin.publish('projects', {
        action: 'update',
        item: { ...items[0], screenshots: [{ src: '/project_images/nope.png', alt: 'x' }] },
        message: 'content(projects): broken',
        baseHash,
      })
    );
    expect(err.status).toBe(422);
    expect(err.message).toContain('[0].screenshots[0].src: "/project_images/nope.png" does not exist in public/');
    expect(fs.readFileSync(repos.contentFile('projects'), 'utf8')).toBe(before);
  });

  it('the preview reports a duplicate slug', async () => {
    const admin = await adminFor();
    const { baseHash } = await admin.read('projects');
    await admin.publish('projects', {
      action: 'create',
      item: { title: 'Second', slug: 'second', description: 'd', techStack: [], tags: [], imageUrl: '/project_images/a.png', githubUrl: 'https://github.com/x/z' },
      message: 'content(projects): add Second',
      baseHash,
    });
    const preview = await admin.preview('projects', {
      action: 'create',
      item: { title: 'Third', slug: 'second', description: 'd', techStack: [], tags: [], imageUrl: '/project_images/a.png', githubUrl: 'https://github.com/x/z' },
    });
    expect(preview.errors).toEqual(['projects.json: [2].slug: duplicate slug "second" (also at [1])']);
  });

  it('creating without a slug generates one from the title', async () => {
    const admin = await adminFor();
    const { baseHash } = await admin.read('projects');
    await admin.publish('projects', {
      action: 'create',
      item: { title: 'Car Price Prediction', description: 'd', techStack: [], tags: [], imageUrl: '/project_images/a.png', githubUrl: 'https://github.com/x/z' },
      message: 'content(projects): add',
      baseHash,
    });
    expect(readJson('projects').map((p: { slug: string }) => p.slug)).toEqual(['car-price-prediction', 'car-price-prediction-2']);
  });

  it('commits an achievement thumbnail from achievement_images', async () => {
    const admin = await adminFor();
    writeIn(path.join(repos.frontend, 'public/achievement_images/cert.png'), PNG);
    const { items, baseHash } = await admin.read('achievements');
    const result = await admin.publish('achievements', {
      action: 'update',
      item: { ...items[0], image: '/achievement_images/cert.png', credentialUrl: 'https://drive.google.com/file/d/x/view' },
      message: 'content(achievements): thumbnail',
      baseHash,
    });
    expect(result.paths.sort()).toEqual(['Frontend/public/achievement_images/cert.png', 'Frontend/src/content/achievements.json']);
  });
});

describe('publish: never commits unrelated work', () => {
  it('leaves staged, unstaged and untracked files elsewhere exactly as they were', async () => {
    fs.writeFileSync(path.join(repos.work, 'README.md'), '# staged edit\n');
    git(repos.work, 'add', 'README.md');
    fs.writeFileSync(path.join(repos.work, 'notes.txt'), 'unstaged edit\n');
    fs.writeFileSync(path.join(repos.work, 'scratch.txt'), 'untracked\n');

    const admin = await adminFor();
    await admin.publish('projects', await titleUpdate(admin));

    expect(git(repos.work, 'show', '--name-only', '--format=', 'HEAD')).toBe('Frontend/src/content/projects.json');
    expect(git(repos.work, 'diff', '--cached', '--name-only')).toBe('README.md');
    expect(git(repos.work, 'diff', '--name-only')).toBe('notes.txt');
    expect(git(repos.work, 'status', '--porcelain', '--', 'scratch.txt')).toBe('?? scratch.txt');
    expect(fs.readFileSync(path.join(repos.work, 'README.md'), 'utf8')).toBe('# staged edit\n');
  });
});

describe('publish: preflight refusals (nothing is written)', () => {
  it('refuses when behind origin/main, and works after pull', async () => {
    const other = repos.otherClone();
    fs.writeFileSync(path.join(other, 'notes.txt'), 'remote change\n');
    git(other, 'commit', '-am', 'remote change');
    git(other, 'push', 'origin', 'main');

    const admin = await adminFor();
    const req = await titleUpdate(admin);
    const original = fs.readFileSync(repos.contentFile('projects'));
    const headBefore = head();
    const err = await rejection(admin.publish('projects', req));
    expect(err.step).toBe('behind');
    expect(err.status).toBe(409);
    expect(err.details).toMatchObject({ behind: 1 });
    expect(fs.readFileSync(repos.contentFile('projects')).equals(original)).toBe(true);
    expect(head()).toBe(headBefore);

    await admin.pull();
    const res = await admin.publish('projects', req);
    expect(remoteHead()).toBe(res.sha);
  });

  it('refuses when local main has unpushed commits', async () => {
    fs.writeFileSync(path.join(repos.work, 'notes.txt'), 'local wip\n');
    git(repos.work, 'commit', '-am', 'local wip');
    const admin = await adminFor();
    const err = await rejection(admin.publish('projects', await titleUpdate(admin)));
    expect(err.step).toBe('preflight');
    expect(err.details).toMatchObject({ ahead: 1 });
  });

  it('refuses when the content file has uncommitted edits', async () => {
    const admin = await adminFor();
    const req = await titleUpdate(admin);
    fs.appendFileSync(repos.contentFile('projects'), '\n');
    const err = await rejection(admin.publish('projects', req));
    expect(err.step).toBe('preflight');
    expect(err.message).toMatch(/uncommitted changes/);
  });

  it('refuses on another branch and during a merge', async () => {
    const admin = await adminFor();
    const req = await titleUpdate(admin);
    git(repos.work, 'checkout', '-q', '-b', 'feature');
    expect((await rejection(admin.publish('projects', req))).message).toMatch(/Not on branch main/);
    git(repos.work, 'checkout', '-q', 'main');
    fs.writeFileSync(path.join(repos.work, '.git/MERGE_HEAD'), `${head()}\n`);
    expect((await rejection(admin.publish('projects', req))).message).toMatch(/merge is in progress/);
  });

  it('refuses a stale baseHash and invalid content', async () => {
    const admin = await adminFor();
    const req = await titleUpdate(admin);
    expect((await rejection(admin.publish('projects', { ...req, baseHash: 'stale' }))).message).toMatch(/changed since you opened it/);
    const bad = await rejection(admin.publish('projects', { ...req, item: { ...req.item, title: '' } }));
    expect(bad.step).toBe('validate');
    expect(bad.status).toBe(422);
    expect(git(repos.work, 'status', '--porcelain')).toBe('');
  });
});

describe('publish: rollback', () => {
  it('rolls back the commit and the file when the push is rejected, keeping other staged work staged', async () => {
    const hook = path.join(repos.remote, 'hooks/pre-receive');
    fs.writeFileSync(hook, '#!/bin/sh\necho "rejected by test hook" >&2\nexit 1\n', { mode: 0o755 });
    fs.writeFileSync(path.join(repos.work, 'README.md'), '# staged edit\n');
    git(repos.work, 'add', 'README.md');

    const admin = await adminFor();
    const original = fs.readFileSync(repos.contentFile('projects'));
    const headBefore = head();
    const remoteBefore = remoteHead();
    const err = await rejection(admin.publish('projects', await titleUpdate(admin)));

    expect(err.step).toBe('push');
    expect(err.message).toMatch(/rejected by test hook/);
    expect(err.details).toMatchObject({ rolledBack: true });
    expect(fs.readFileSync(repos.contentFile('projects')).equals(original)).toBe(true);
    expect(head()).toBe(headBefore);
    expect(remoteHead()).toBe(remoteBefore);
    expect(git(repos.work, 'diff', '--cached', '--name-only')).toBe('README.md');
    expect(admin.getLastPublish()).toMatchObject({ ok: false, step: 'push' });
  });

  it('treats a push that errored but landed on the remote as a success (no rollback)', async () => {
    const admin = await adminFor((real) => async (args, opts) => {
      if (args[0] === 'push') {
        await real(args, opts);
        throw new GitCommandError(args, 'fatal: the remote end hung up unexpectedly', false);
      }
      return real(args, opts);
    });
    const result = await admin.publish('projects', await titleUpdate(admin));
    expect(result.pushWarning).toMatch(/already has the commit/);
    expect(remoteHead()).toBe(result.sha);
    expect(head()).toBe(result.sha);
    expect(readJson('projects')[0].title).toBe('Car Price Predictor');
    expect(git(repos.work, 'rev-list', '--count', 'HEAD...origin/main')).toBe('0');
  });

  it('reports a push timeout as a likely credential prompt and rolls back', async () => {
    const admin = await adminFor((real) => async (args, opts) => {
      if (args[0] === 'push') throw new GitCommandError(args, '', true);
      return real(args, opts);
    });
    const original = fs.readFileSync(repos.contentFile('projects'));
    const headBefore = head();
    const err = await rejection(admin.publish('projects', await titleUpdate(admin)));
    expect(err.step).toBe('push');
    expect(err.message).toContain('git timed out (credential prompt?)');
    expect(fs.readFileSync(repos.contentFile('projects')).equals(original)).toBe(true);
    expect(head()).toBe(headBefore);
  });
});

describe('publish: mutex', () => {
  it('refuses a second publish while one is running', async () => {
    const admin = await adminFor();
    const req = await titleUpdate(admin);
    const results = await Promise.allSettled([admin.publish('projects', req), admin.publish('projects', req)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejected = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejected.reason).toMatchObject({ status: 409, step: 'busy' });
  });
});

describe('undo-last', () => {
  it('reverts the last admin publish (including an added image) and pushes', async () => {
    const admin = await adminFor();
    const original = fs.readFileSync(repos.contentFile('projects'), 'utf8');
    writeIn(path.join(repos.frontend, 'public/project_images/new.png'), PNG);
    const { items, baseHash } = await admin.read('projects');
    const published = await admin.publish('projects', {
      action: 'update',
      item: { ...items[0], imageUrl: '/project_images/new.png' },
      message: 'content(projects): new image',
      baseHash,
    });

    const undo = await admin.undoLast();
    expect(fs.readFileSync(repos.contentFile('projects'), 'utf8')).toBe(original);
    expect(fs.existsSync(path.join(repos.frontend, 'public/project_images/new.png'))).toBe(false);
    expect(remoteHead()).toBe(undo.sha);
    const body = git(repos.work, 'log', '-1', '--format=%B');
    expect(body).toContain('Revert "content(projects): new image"');
    expect(body).toContain(`Admin-Undo: ${published.sha}`);

    // Nothing left to undo: the only admin publish has been undone.
    expect((await rejection(admin.undoLast())).status).toBe(404);
  });

  it('refuses when the files changed after that publish', async () => {
    const admin = await adminFor();
    await admin.publish('projects', await titleUpdate(admin));
    fs.writeFileSync(repos.contentFile('projects'), fs.readFileSync(repos.contentFile('projects'), 'utf8').replace('Predictor', 'Estimator'));
    git(repos.work, 'commit', '-qam', 'manual edit');
    git(repos.work, 'push', '-q', 'origin', 'main');
    const err = await rejection(admin.undoLast());
    expect(err.status).toBe(409);
    expect(err.message).toMatch(/changed after that publish/);
  });
});

describe('git runner', () => {
  it('kills a hung command and reports a timeout', async () => {
    const run = createGit(repos.work, { network: 60_000, local: 200 });
    const err = (await run(['-c', 'alias.hang=!sleep 3', 'hang']).catch((e) => e)) as GitCommandError;
    expect(err).toBeInstanceOf(GitCommandError);
    expect(err.timedOut).toBe(true);
    expect(err.message).toBe('git timed out (credential prompt?)');
  });

  it('never prompts for credentials', async () => {
    const run = createGit(repos.work);
    await run(['remote', 'add', 'nowhere', 'https://127.0.0.1:9/none.git']);
    const err = (await run(['ls-remote', 'nowhere']).catch((e) => e)) as GitCommandError;
    expect(err).toBeInstanceOf(GitCommandError);
    expect(err.timedOut).toBe(false);
  });
});

describe('the content guard on every save', () => {
  it('refuses a change with a phone number, names the field and not the number, and writes nothing', async () => {
    const admin = await adminFor();
    const before = fs.readFileSync(repos.contentFile('projects'), 'utf8');
    const headBefore = head();
    const req = await titleUpdate(admin, 'Call +91 98765 43210');
    const err = await rejection(admin.publish('projects', req));
    expect(err.status).toBe(422);
    expect(err.step).toBe('guard');
    expect(err.message).toMatch(/^Not saved:\ntitle: looks like a phone number/);
    expect(err.message).not.toMatch(/98765/);
    expect(fs.readFileSync(repos.contentFile('projects'), 'utf8')).toBe(before);
    expect(head()).toBe(headBefore);
  });

  it('checks the commit message too', async () => {
    const admin = await adminFor();
    const req = { ...(await titleUpdate(admin)), message: 'content: call 9876543210' };
    expect((await rejection(admin.publish('projects', req))).message).toMatch(/commit message: looks like a phone number/);
  });

  it('shows the problem in the preview, before publishing', async () => {
    const admin = await adminFor();
    const { items } = await admin.read('projects');
    const preview = await admin.preview('projects', { action: 'update', item: { ...items[0], description: 'Ring 98765 43210 any time.' } });
    expect(preview.errors).toEqual([expect.stringMatching(/^description: looks like a phone number/)]);
  });
});

describe('site.json (one record)', () => {
  it('can be changed but not added to or removed from', async () => {
    const admin = await adminFor();
    for (const action of ['create', 'delete'] as const) {
      const err = await rejection(admin.publish('site', { action, id: 'site', item: { id: 'site' }, message: 'content(site): x', baseHash: 'h' }));
      expect(err.status).toBe(400);
      expect(err.message).toMatch(/one record/);
      expect((await rejection(admin.preview('site', { action, id: 'site' }))).status).toBe(400);
    }
  });
});

describe('site.json photos', () => {
  // The real site record, with two hero photos and a terminus photo that exist in the test repo.
  const seedSite = () => {
    const [site] = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../src/content/site.json'), 'utf8'));
    const photo = (n: string) => ({ src: `/photos/${n}.webp`, small: `/photos/${n}-600.webp`, alt: `Photo ${n}` });
    const record = { ...site, photos: [photo('one'), photo('two')], terminus: { ...site.terminus, photo: { ...site.terminus.photo, src: '/photos/end.webp', small: '/photos/end-960.webp' } } };
    for (const f of ['one', 'one-600', 'two', 'two-600', 'end', 'end-960']) writeIn(path.join(repos.frontend, 'public/photos', `${f}.webp`), PNG);
    writeIn(repos.contentFile('site'), `${JSON.stringify([record], null, 2)}\n`);
    git(repos.work, 'add', '-A');
    git(repos.work, 'commit', '-m', 'site');
    git(repos.work, 'push', 'origin', 'main');
    return record;
  };

  it('a photo taken out of the hero is deleted with it; a new upload is committed with both its sizes', async () => {
    const record = seedSite();
    const admin = await adminFor();
    // An uploaded photo (its two files, not committed yet).
    for (const f of ['hero-abc', 'hero-abc-600']) writeIn(path.join(repos.frontend, 'public/photos', `${f}.webp`), PNG);
    const { baseHash } = await admin.read('site');
    const item = { ...record, photos: [{ src: '/photos/hero-abc.webp', small: '/photos/hero-abc-600.webp', alt: 'New' }, record.photos[0]] };
    await admin.publish('site', { action: 'update', item, message: 'content(site): photos', baseHash });

    const changed = git(repos.work, 'show', '--name-status', '--no-renames', '--format=', 'HEAD').split('\n').sort();
    expect(changed).toEqual(
      [
        'A\tFrontend/public/photos/hero-abc-600.webp',
        'A\tFrontend/public/photos/hero-abc.webp',
        'D\tFrontend/public/photos/two-600.webp',
        'D\tFrontend/public/photos/two.webp',
        'M\tFrontend/src/content/site.json',
      ].sort()
    );
    expect(fs.existsSync(path.join(repos.frontend, 'public/photos/two.webp'))).toBe(false);
    expect(fs.existsSync(path.join(repos.frontend, 'public/photos/one.webp'))).toBe(true);
    expect(git(repos.work, 'status', '--porcelain')).toBe('');
  });

  it('a failed push puts the deleted photo back', async () => {
    const record = seedSite();
    const admin = await adminFor((real) => async (args, o) => (args[0] === 'push' ? Promise.reject(new Error('push refused')) : real(args, o)));
    const { baseHash } = await admin.read('site');
    await rejection(admin.publish('site', { action: 'update', item: { ...record, photos: [record.photos[0]] }, message: 'content(site): photos', baseHash }));
    expect(fs.readFileSync(path.join(repos.frontend, 'public/photos/two.webp')).equals(PNG)).toBe(true);
    expect(git(repos.work, 'status', '--porcelain')).toBe('');
  });
});
