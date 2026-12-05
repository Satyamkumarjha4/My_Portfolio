import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GENERATED_NOTE, refreshReadmes, requestWithRetries, writeAtomic } from './readmes.mjs';

let dir;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'readmes-'));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const project = (slug, extra = {}) => ({ slug, title: `Title of ${slug}`, githubUrl: `https://github.com/octo/${slug}`, ...extra });
const file = (slug) => path.join(dir, `${slug}.json`);
const read = (slug) => JSON.parse(fs.readFileSync(file(slug), 'utf8'));
const files = () => fs.readdirSync(dir).sort();

const b64 = (s) => Buffer.from(s).toString('base64');
const apiBody = (slug, markdown, over = {}) => ({
  name: 'README.md',
  path: 'README.md',
  sha: 'sha-1',
  html_url: `https://github.com/octo/${slug}/blob/main/README.md`,
  download_url: `https://raw.githubusercontent.com/octo/${slug}/main/README.md`,
  encoding: 'base64',
  content: b64(markdown),
  ...over,
});
const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
const text = 'A real README with enough words in it to be worth showing. '.repeat(6);

const run = (projects, fetchImpl, over = {}) => {
  const warnings = [];
  const logs = [];
  return refreshReadmes({ projects, cacheDir: dir, fetchImpl, token: undefined, sleepImpl: async () => {}, log: (m) => logs.push(m), warn: (m) => warnings.push(m), ...over }).then((r) => ({ ...r, logs, warnings: r.warnings }));
};

describe('a README that is found (200)', () => {
  it('renders it, writes <slug>.json with the metadata, and marks the file as generated', async () => {
    const fetchImpl = vi.fn(async () => json(apiBody('demo', `# demo\n\n${text}\n\n![x](docs/x.png)`), 200, { etag: '"abc"' }));
    const { results } = await run([project('demo')], fetchImpl, { now: () => new Date('2026-12-01T10:00:00Z') });
    expect(results).toEqual([{ slug: 'demo', status: 'ok', outcome: 'created' }]);
    const c = read('demo');
    expect(c).toMatchObject({
      $generated: GENERATED_NOTE,
      slug: 'demo',
      status: 'ok',
      sha: 'sha-1',
      etag: '"abc"',
      fetchedAt: '2026-12-01T10:00:00.000Z',
      source: { owner: 'octo', repo: 'demo', ref: 'main', path: 'README.md', htmlUrl: 'https://github.com/octo/demo/blob/main/README.md' },
    });
    expect(c.html).toContain('https://raw.githubusercontent.com/octo/demo/main/docs/x.png')
    expect(c.html).not.toContain('<h') // the title "# demo" is the repo name, dropped
    expect(c.textLength).toBeGreaterThan(200);
    expect(c.headings).toEqual([]);
    expect(files()).toEqual(['demo.json']);
  });

  it('asks the API for the right repository, with the right headers (and the token when there is one)', async () => {
    const fetchImpl = vi.fn(async () => json(apiBody('demo', text)));
    await run([project('demo', { githubUrl: 'https://github.com/octo/demo' })], fetchImpl, { token: 'secret-token' });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.github.com/repos/octo/demo/readme');
    expect(init.headers).toMatchObject({ Accept: 'application/vnd.github+json', Authorization: 'Bearer secret-token' });
    expect(init.headers['User-Agent']).toBe('portfolio-readme-cache');
    expect(init.headers).not.toHaveProperty('If-None-Match');
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('sends no Authorization header without a token', async () => {
    const fetchImpl = vi.fn(async () => json(apiBody('demo', text)));
    await run([project('demo')], fetchImpl);
    expect(fetchImpl.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('asks for a folder and a ref when the project names them', async () => {
    const fetchImpl = vi.fn(async () => json(apiBody('demo', text, { path: 'apps/web/README.md', download_url: 'https://raw.githubusercontent.com/octo/demo/dev/apps/web/README.md' })));
    await run([project('demo', { githubUrl: 'https://github.com/octo/demo/tree/dev/apps/web' })], fetchImpl);
    expect(fetchImpl.mock.calls[0][0]).toBe('https://api.github.com/repos/octo/demo/readme/apps/web?ref=dev');
    const c = read('demo');
    expect(c.source).toMatchObject({ ref: 'dev', path: 'apps/web/README.md' });
  });

  it('takes the branch for relative links from the answer (the default branch), and the folder from the README\'s path', async () => {
    const fetchImpl = vi.fn(async () =>
      json(apiBody('demo', `${text}\n\n![p](pic.png)`, { path: 'docs/README.md', download_url: 'https://raw.githubusercontent.com/octo/demo/trunk/docs/README.md' })),
    );
    await run([project('demo', { readme: { repo: 'octo/demo', path: 'docs' } })], fetchImpl);
    expect(read('demo').html).toContain('https://raw.githubusercontent.com/octo/demo/trunk/docs/pic.png');
  });

  it('falls back to HEAD when the answer does not say which branch it came from', async () => {
    const fetchImpl = vi.fn(async () => json(apiBody('demo', `${text}\n\n![p](pic.png)`, { download_url: null })));
    await run([project('demo')], fetchImpl);
    expect(read('demo').html).toContain('https://raw.githubusercontent.com/octo/demo/HEAD/pic.png');
  });

  it('writes nothing outside the cache folder, and leaves no temp file behind', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text)));
    expect(files()).toEqual(['demo.json']);
    expect(fs.readdirSync(os.tmpdir()).filter((f) => f.endsWith('.tmp') && f.startsWith('.demo'))).toEqual([]);
  });
});

describe('a README that has not changed (304)', () => {
  it('sends If-None-Match, keeps the file exactly as it was, and reports it as kept', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text), 200, { etag: '"abc"' }), { now: () => new Date('2026-12-01T10:00:00Z') });
    const before = fs.readFileSync(file('demo'), 'utf8');
    const fetchImpl = vi.fn(async () => new Response(null, { status: 304 }));
    const { results, warnings } = await run([project('demo')], fetchImpl, { now: () => new Date('2027-01-01T00:00:00Z') });
    expect(fetchImpl.mock.calls[0][1].headers['If-None-Match']).toBe('"abc"');
    expect(results).toEqual([{ slug: 'demo', status: 'ok', outcome: 'kept' }]);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
    expect(warnings).toEqual([]);
  });

  it('does not send If-None-Match when the project now points somewhere else, or with --force', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text), 200, { etag: '"abc"' }));
    const moved = vi.fn(async () => json(apiBody('demo', text)));
    await run([project('demo', { githubUrl: 'https://github.com/octo/other' })], moved);
    expect(moved.mock.calls[0][1].headers).not.toHaveProperty('If-None-Match');
    const forced = vi.fn(async () => json(apiBody('demo', text)));
    await run([project('demo', { githubUrl: 'https://github.com/octo/other' })], forced, { force: true });
    expect(forced.mock.calls[0][1].headers).not.toHaveProperty('If-None-Match');
  });

  it('a 200 with identical content does not touch the file (no timestamp churn in git)', async () => {
    const answer = () => json(apiBody('demo', text), 200, { etag: '"abc"' });
    await run([project('demo')], async () => answer(), { now: () => new Date('2026-12-01T10:00:00Z') });
    const before = fs.readFileSync(file('demo'), 'utf8');
    const { results } = await run([project('demo')], async () => answer(), { now: () => new Date('2027-05-05T00:00:00Z') });
    expect(results[0].outcome).toBe('unchanged');
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('a changed README replaces the file', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text), 200, { etag: '"a"' }));
    const { results } = await run([project('demo')], async () => json(apiBody('demo', `${text} More.`, { sha: 'sha-2' }), 200, { etag: '"b"' }));
    expect(results[0].outcome).toBe('updated');
    expect(read('demo')).toMatchObject({ sha: 'sha-2', etag: '"b"' });
  });
});

describe('no README (404, also what a private or deleted repository looks like)', () => {
  it('writes status not-found with no html, replacing an earlier copy, so a repo made private stops showing', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text)));
    expect(read('demo').status).toBe('ok');
    const { results } = await run([project('demo')], async () => json({ message: 'Not Found' }, 404));
    expect(results[0]).toMatchObject({ status: 'not-found', outcome: 'updated' });
    const c = read('demo');
    expect(c.status).toBe('not-found');
    expect(c.html).toBeUndefined();
    expect(c.source).toMatchObject({ owner: 'octo', repo: 'demo', htmlUrl: 'https://github.com/octo/demo' });
  });
});

describe('failures keep the last good copy and never fail the run', () => {
  const seed = async (slug = 'demo') => {
    await run([project(slug)], async () => json(apiBody(slug, text), 200, { etag: '"abc"' }));
    return fs.readFileSync(file(slug), 'utf8');
  };

  it('a network error: retries, then keeps the file and warns', async () => {
    const before = await seed();
    const fetchImpl = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const { results, warnings } = await run([project('demo')], fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(3); // the first try and two retries
    expect(results).toEqual([{ slug: 'demo', status: 'ok', outcome: 'kept' }]);
    expect(warnings).toEqual(['demo: network error: fetch failed; kept the existing README']);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('a timeout is reported as one', async () => {
    await seed();
    const fetchImpl = vi.fn(async () => {
      throw Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    });
    const { warnings } = await run([project('demo')], fetchImpl);
    expect(warnings[0]).toBe('demo: no answer within 10 s; kept the existing README');
  });

  it('a 5xx is retried (and succeeds if a retry does)', async () => {
    await seed();
    const answers = [json({}, 503), json({}, 502), json(apiBody('demo', `${text} Edited.`), 200, { etag: '"new"' })];
    const fetchImpl = vi.fn(async () => answers.shift());
    const { results, warnings } = await run([project('demo')], fetchImpl);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
    expect(results[0].outcome).toBe('updated');
    expect(warnings).toEqual([]);
  });

  it('a 5xx that never goes away keeps the file and warns', async () => {
    const before = await seed();
    const { warnings } = await run([project('demo')], async () => json({}, 500));
    expect(warnings).toEqual(['demo: GitHub answered 500; kept the existing README']);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('a rate limit (403 with no calls left, or 429) keeps the file, without retrying', async () => {
    const before = await seed();
    const limited = vi.fn(async () => json({ message: 'rate limit exceeded' }, 403, { 'x-ratelimit-remaining': '0' }));
    const r1 = await run([project('demo')], limited);
    expect(limited).toHaveBeenCalledTimes(1);
    expect(r1.warnings).toEqual(['demo: GitHub rate limit reached; kept the existing README']);
    const r2 = await run([project('demo')], async () => json({}, 429));
    expect(r2.warnings).toEqual(['demo: GitHub rate limit reached; kept the existing README']);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('other 4xx answers (a bad token, a legal block) keep the file and warn; a plain 403 is not a rate limit', async () => {
    const before = await seed();
    for (const status of [401, 403, 410, 451]) {
      const { warnings, results } = await run([project('demo')], async () => json({ message: 'no' }, status));
      expect(warnings, String(status)).toEqual([`demo: GitHub answered ${status}; kept the existing README`]);
      expect(results[0].outcome).toBe('kept');
    }
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('an answer that is not JSON keeps the file and warns', async () => {
    const before = await seed();
    const { warnings } = await run([project('demo')], async () => new Response('<html>oops</html>', { status: 200 }));
    expect(warnings).toEqual(['demo: GitHub sent an unreadable answer; kept the existing README']);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('a README that cannot be rendered keeps the file and warns', async () => {
    const before = await seed();
    const { warnings } = await run([project('demo')], async () => json(apiBody('demo', '<div>'.repeat(20_000))));
    expect(warnings[0]).toMatch(/^demo: the README could not be rendered \(the README is nested too deeply to render\); kept the existing README$/);
    expect(fs.readFileSync(file('demo'), 'utf8')).toBe(before);
  });

  it('one failing project does not stop the others, and a failure with no earlier copy writes nothing', async () => {
    const fetchImpl = vi.fn(async (url) => (String(url).includes('/bad/') ? json({}, 500) : json(apiBody('good', text))));
    const { results, warnings } = await run([project('bad'), project('good')], fetchImpl);
    expect(results.map((r) => [r.slug, r.outcome])).toEqual([['bad', 'kept'], ['good', 'created']]);
    expect(warnings).toHaveLength(1);
    expect(files()).toEqual(['good.json']);
  });

  it('the retries wait a little longer each time', async () => {
    const waits = [];
    const fetchImpl = vi.fn(async () => json({}, 503));
    await requestWithRetries(fetchImpl, 'https://x', {}, { sleepImpl: async (ms) => void waits.push(ms) });
    expect(waits).toEqual([1000, 2000]);
  });

  it('times out after 10 seconds by default, using an abort signal', async () => {
    const fetchImpl = vi.fn((url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('timeout'), { name: 'TimeoutError' })))));
    const result = await requestWithRetries(fetchImpl, 'https://x', {}, { timeoutMs: 20, retries: 0 });
    expect(result).toEqual({ kind: 'failed', why: 'no answer within 0.02 s' });
  });
});

describe('what is skipped, or too big', () => {
  it('writes status skipped (and makes no request) for readme false, an account page and a single file', async () => {
    const fetchImpl = vi.fn();
    const { results } = await run(
      [project('off', { readme: false }), project('acct', { githubUrl: 'https://github.com/octo' }), project('single', { githubUrl: 'https://github.com/octo/x/blob/main/a.py' })],
      fetchImpl,
    );
    expect(fetchImpl).not.toHaveBeenCalled();
    expect(results.map((r) => r.status)).toEqual(['skipped', 'skipped', 'skipped']);
    expect(read('off')).toMatchObject({ status: 'skipped', reason: 'disabled', source: null });
    expect(read('acct').reason).toBe('profile');
    expect(read('single').reason).toBe('file');
    expect(read('off').html).toBeUndefined();
  });

  it('turning a project off replaces its cached README with a skipped one', async () => {
    await run([project('demo')], async () => json(apiBody('demo', text)));
    await run([project('demo', { readme: false })], vi.fn());
    expect(read('demo')).toMatchObject({ status: 'skipped', reason: 'disabled' });
  });

  it('a README that is not markdown (.rst, .txt, no extension) is skipped', async () => {
    for (const name of ['README.rst', 'README.txt', 'README']) {
      const { results } = await run([project('demo')], async () => json(apiBody('demo', text, { name, path: name })));
      expect(results[0].status, name).toBe('skipped');
      expect(read('demo')).toMatchObject({ status: 'skipped', reason: 'not-markdown' });
    }
    for (const name of ['readme.markdown', 'README.MD', 'Readme.mdown']) {
      const { results } = await run([project('demo')], async () => json(apiBody('demo', text, { name, path: name })));
      expect(results[0].status, name).toBe('ok');
    }
  });

  it('markdown over 100 kB is too-large: no html is stored, but the link to it is', async () => {
    const big = `# t\n\n${'word '.repeat(25_000)}`;
    expect(big.length).toBeGreaterThan(100_000);
    const { results } = await run([project('demo')], async () => json(apiBody('demo', big)));
    expect(results[0].status).toBe('too-large');
    const c = read('demo');
    expect(c).toMatchObject({ status: 'too-large', html: null, headings: [], textLength: 0 });
    expect(c.source.htmlUrl).toBe('https://github.com/octo/demo/blob/main/README.md');
  });

  it('markdown that renders to over 150 kB of HTML is too-large too', async () => {
    const dense = '[a](x) '.repeat(11_000); // ~77 kB of markdown, ~220 kB of HTML
    expect(dense.length).toBeLessThan(100_000);
    const { results } = await run([project('demo')], async () => json(apiBody('demo', dense)));
    expect(results[0].status).toBe('too-large');
  }, 20_000); // renders a very large document: slow when the whole suite runs at once
});

describe('orphans and atomic writes', () => {
  it('removes cache files for slugs that no project has any more, and leftover temp files', async () => {
    fs.writeFileSync(file('renamed-away'), '{}');
    fs.writeFileSync(path.join(dir, '.demo.json.1234.tmp'), 'half');
    fs.writeFileSync(path.join(dir, 'notes.txt'), 'keep me');
    const { results, logs } = await run([project('demo')], async () => json(apiBody('demo', text)));
    expect(files()).toEqual(['demo.json', 'notes.txt']);
    expect(results).toContainEqual({ slug: 'renamed-away', status: 'orphan', outcome: 'removed' });
    expect(logs).toContain('renamed-away.json: removed (no project has that slug)');
  });

  it('writeAtomic replaces the file in one step, via a temp file in the same folder', () => {
    fs.writeFileSync(file('x'), 'old');
    const rename = vi.spyOn(fs, 'renameSync');
    writeAtomic(file('x'), 'new');
    expect(fs.readFileSync(file('x'), 'utf8')).toBe('new');
    const [from, to] = rename.mock.calls[0];
    expect(path.dirname(String(from))).toBe(path.dirname(String(to)));
    expect(path.basename(String(from))).toMatch(/^\.x\.json\.\d+\.tmp$/);
    expect(files()).toEqual(['x.json']);
    rename.mockRestore();
  });

  it('if the final rename fails, the old file is intact', () => {
    fs.writeFileSync(file('x'), 'old');
    const rename = vi.spyOn(fs, 'renameSync').mockImplementation(() => {
      throw new Error('disk full');
    });
    expect(() => writeAtomic(file('x'), 'new')).toThrow('disk full');
    expect(fs.readFileSync(file('x'), 'utf8')).toBe('old');
    rename.mockRestore();
  });

  it('creates the cache folder when it does not exist', async () => {
    const nested = path.join(dir, 'a/b');
    await refreshReadmes({ projects: [project('off', { readme: false })], cacheDir: nested, fetchImpl: vi.fn(), sleepImpl: async () => {} });
    expect(fs.existsSync(path.join(nested, 'off.json'))).toBe(true);
  });

  it('is deterministic: files are written in slug order, as stable JSON with a final newline', async () => {
    const { logs } = await run([project('b', { readme: false }), project('a', { readme: false })], vi.fn());
    expect(logs.map((l) => l.split(':')[0])).toEqual(['a', 'b']);
    const raw = fs.readFileSync(file('a'), 'utf8');
    expect(raw.endsWith('}\n')).toBe(true);
    expect(raw).toBe(`${JSON.stringify(JSON.parse(raw), null, 2)}\n`);
  });
});

describe('the committed cache', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const projects = JSON.parse(fs.readFileSync(path.join(root, 'src/content/projects.json'), 'utf8'));
  const cacheDir = path.join(root, 'src/generated/readmes');

  it('has exactly one file per project, no more', () => {
    expect(fs.readdirSync(cacheDir).sort()).toEqual(projects.map((p) => `${p.slug}.json`).sort());
  });

  it('every file is marked as generated and says its status; skipped ones say why', () => {
    for (const p of projects) {
      const c = JSON.parse(fs.readFileSync(path.join(cacheDir, `${p.slug}.json`), 'utf8'));
      expect(c.$generated).toBe(GENERATED_NOTE);
      expect(c.slug).toBe(p.slug);
      expect(['ok', 'not-found', 'skipped', 'too-large']).toContain(c.status);
      if (c.status === 'skipped') expect(c.reason).toBeTruthy();
      // a README that is only a heading renders to nothing, and the page then hides the section
      if (c.status === 'ok') expect(c.html.length > 0).toBe(c.textLength > 0);
    }
  });

  it('the projects switched off have skipped files; the public repositories have a README', () => {
    const status = Object.fromEntries(projects.map((p) => [p.slug, JSON.parse(fs.readFileSync(path.join(cacheDir, `${p.slug}.json`), 'utf8')).status]));
    expect(status).toEqual({ socra: 'skipped', med: 'skipped', dbllm: 'ok', movie: 'ok', food: 'skipped', lab: 'skipped', car: 'ok', ttt: 'skipped', binge: 'skipped', contact: 'skipped' });
  });

  it('the stored HTML passes the same safety rules as freshly rendered HTML (no scripts, handlers, style, frames)', () => {
    for (const p of projects) {
      const c = JSON.parse(fs.readFileSync(path.join(cacheDir, `${p.slug}.json`), 'utf8'));
      if (!c.html) continue;
      expect(c.html).not.toMatch(/<\s*(script|iframe|object|embed|svg|style|form)\b/i);
      expect(c.html).not.toMatch(/\son[a-z]+\s*=\s*["'a-z]/i);
      expect(c.html).not.toMatch(/\sstyle\s*=/i);
      expect(c.html).not.toMatch(/(href|src)\s*=\s*["']\s*(javascript|data|vbscript):/i);
    }
  });
});
