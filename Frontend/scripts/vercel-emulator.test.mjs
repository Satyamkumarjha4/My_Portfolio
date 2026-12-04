import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { compileSource, createVercelServer } from './vercel-emulator.mjs';

const root = path.resolve(import.meta.dirname, '..');
const vercelJson = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));

let dist;
let base;
let emulator;

beforeAll(async () => {
  dist = fs.mkdtempSync(path.join(os.tmpdir(), 'emu-'));
  const put = (rel, body) => {
    fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
    fs.writeFileSync(path.join(dist, rel), body);
  };
  put('index.html', 'HOME');
  put('projects/car/index.html', 'PROJECT car');
  put('work/acme/index.html', 'WORK acme');
  put('work/acme/billing/index.html', 'CASE FILE acme/billing');
  put('file/c10/index.html', 'FILE c10');
  put('404.html', 'NOT FOUND PAGE');
  put('assets/app-abc.js', 'console.log(1)');
  put('og-image.png', 'png');
  emulator = createVercelServer({ distDir: dist, vercelJson });
  await new Promise((r) => emulator.server.listen(0, r));
  base = `http://localhost:${emulator.server.address().port}`;
});
afterAll(() => {
  emulator.server.close();
  fs.rmSync(dist, { recursive: true });
});

const get = (p, init) => fetch(base + p, init);

describe('routing like vercel.json', () => {
  it('serves the home page and every project page directly (deep links)', async () => {
    expect(await (await get('/')).text()).toBe('HOME');
    expect(await (await get('/projects/car')).text()).toBe('PROJECT car');
  });

  it('serves a project page at /projects/<slug>, with and without a trailing slash', async () => {
    for (const p of ['/projects/car', '/projects/car/']) {
      const res = await get(p);
      expect(res.status, p).toBe(200);
      expect(await res.text()).toBe('PROJECT car');
    }
  });

  it.each([
    ['/work/acme', 'WORK acme'],
    ['/work/acme/billing', 'CASE FILE acme/billing'],
    ['/file/c10', 'FILE c10'],
  ])('serves the prebuilt page of %s (the line links there), with and without a trailing slash', async (p, body) => {
    for (const url of [p, `${p}/`]) {
      const res = await get(url);
      expect(res.status, url).toBe(200);
      expect(await res.text(), url).toBe(body);
    }
  });

  it.each([
    ['/contact', '/#terminus'],
    ['/status', '/'],
    ['/about', '/#journey'],
    ['/projects', '/#journey'],
    ['/info', '/'],
  ])('redirects the removed page %s to %s (308), with or without a trailing slash', async (from, to) => {
    for (const p of [from, `${from}/`]) {
      const res = await get(p, { redirect: 'manual' });
      expect(res.status, p).toBe(308);
      expect(res.headers.get('location'), p).toBe(to);
    }
  });

  it.each([
    ['binge-plus', 'binge'],
    ['car-price-predictor', 'car'],
    ['contact-manager', 'contact'],
    ['movie-buddy', 'movie'],
    ['tic-tac-toe-ai', 'ttt'],
  ])('redirects the old project URL %s to %s (308) before the page rewrite can take it', async (from, to) => {
    const slugs = JSON.parse(fs.readFileSync(path.join(root, 'src/content/projects.json'), 'utf8')).map((p) => p.slug);
    expect(slugs).toContain(to);
    expect(slugs).not.toContain(from);
    for (const p of [`/projects/${from}`, `/projects/${from}/`]) {
      const res = await get(p, { redirect: 'manual' });
      expect(res.status, p).toBe(308);
      expect(res.headers.get('location'), p).toBe(`/projects/${to}`);
    }
  });

  it('does not chain redirects: no target is itself redirected', () => {
    const sources = new Set(vercelJson.redirects.map((r) => r.source));
    for (const r of vercelJson.redirects) expect(sources.has(r.destination.split('#')[0] || '/__none__'), r.source).toBe(false);
  });

  it('does not serve the admin in production: /admin is a real 404', async () => {
    for (const p of ['/admin', '/admin/login', '/admin/table/projects']) {
      expect((await get(p)).status, p).toBe(404);
    }
  });

  it('returns a real 404 for everything else, with the 404.html page as the body', async () => {
    for (const p of ['/nope', '/projects/unknown', '/projects/unknown/', '/projects/a/b', '/Status', '/assets/missing.js', '/work/unknown', '/work/acme/unknown', '/work/acme/billing/x', '/file/unknown', '/file', '/work']) {
      const res = await get(p);
      expect(res.status, p).toBe(404);
      expect(res.headers.get('content-type'), p).toContain('text/html');
      expect(await res.text(), p).toBe('NOT FOUND PAGE');
    }
  });

  it('answers a HEAD request for a missing page with a 404 and no body', async () => {
    const res = await get('/projects/unknown', { method: 'HEAD' });
    expect(res.status).toBe(404);
    expect(await res.text()).toBe('');
  });

  it('serves static files and does not escape dist/', async () => {
    expect((await get('/og-image.png')).status).toBe(200);
    expect((await get('/..%2f..%2fetc/passwd')).status).toBe(404);
  });
});

describe('headers from vercel.json', () => {
  it('sets immutable caching only on /assets/*', async () => {
    expect((await get('/assets/app-abc.js')).headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
    expect((await get('/about')).headers.get('cache-control')).toBeNull();
  });

  it('sets the security headers on pages and on 404s', async () => {
    for (const p of ['/about', '/nope']) {
      const h = (await get(p)).headers;
      expect(h.get('x-content-type-options'), p).toBe('nosniff');
      expect(h.get('x-frame-options'), p).toBe('DENY');
      expect(h.get('content-security-policy'), p).toBeTruthy();
    }
  });

  it('serves the CSP from vercel.json, with no external API host in connect-src', async () => {
    const original = vercelJson.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
    const served = (await get('/')).headers.get('content-security-policy');
    expect(served).toBe(original);
    expect(served).toContain("connect-src 'self';");
    // nothing on the site is framed any more (certificates open in a new tab), so nothing may be
    expect(served).toContain('frame-src https://www.youtube-nocookie.com;');
    expect(served).not.toMatch(/google\.com|usercontent/);
    expect(served).toContain("frame-ancestors 'none'");
    expect(served).not.toContain('onrender.com');
  });
});

describe('without a 404.html', () => {
  it('falls back to the plain text 404', async () => {
    const bare = fs.mkdtempSync(path.join(os.tmpdir(), 'emu-bare-'));
    fs.writeFileSync(path.join(bare, 'index.html'), 'HOME');
    const { server } = createVercelServer({ distDir: bare, vercelJson });
    await new Promise((r) => server.listen(0, r));
    const res = await fetch(`http://localhost:${server.address().port}/projects/unknown`);
    expect(res.status).toBe(404);
    expect(await res.text()).toBe('404: NOT_FOUND');
    server.close();
    fs.rmSync(bare, { recursive: true });
  });
});

describe('the /projects/:slug rewrite in vercel.json', () => {
  const rule = vercelJson.rewrites.find((r) => r.source === '/projects/:slug');

  it('exists and points at the prebuilt page of the same slug', () => {
    expect(rule).toEqual({ source: '/projects/:slug', destination: '/projects/:slug/index.html' });
  });

  it('matches exactly one path segment, so /projects and deeper paths are left alone', () => {
    const { regex, names } = compileSource(rule.source);
    expect(names).toEqual(['slug']);
    expect(regex.test('/projects/car')).toBe(true);
    expect(regex.test('/projects')).toBe(false);
    expect(regex.test('/projects/a/b')).toBe(false);
  });

  it('is the only /projects rewrite: the old /about, /projects and /info page rewrites are gone', () => {
    expect(vercelJson.rewrites.map((r) => r.source)).toEqual(['/projects/:slug', '/work/:company', '/work/:company/:file', '/file/:slug']);
  });
});

describe('helpers', () => {
  it('compileSource handles named groups and wildcards', () => {
    expect(compileSource('/:route(about|info)').regex.test('/about')).toBe(true);
    expect(compileSource('/:route(about|info)').regex.test('/aboutx')).toBe(false);
    expect(compileSource('/admin/:path*').regex.test('/admin/a/b')).toBe(true);
    expect(compileSource('/assets/(.*)').regex.test('/assets/x.js')).toBe(true);
  });
});
