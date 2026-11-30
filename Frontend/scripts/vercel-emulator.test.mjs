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
  for (const r of ['about', 'projects', 'info']) put(`${r}/index.html`, `PAGE ${r}`);
  put('projects/car-price-predictor/index.html', 'PROJECT car-price-predictor');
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
  it('serves each prebuilt route directly (deep links)', async () => {
    expect(await (await get('/')).text()).toBe('HOME');
    for (const r of ['about', 'projects', 'info']) {
      const res = await get(`/${r}`);
      expect(res.status, r).toBe(200);
      expect(await res.text()).toBe(`PAGE ${r}`);
    }
  });

  it('serves a project page at /projects/<slug>, with and without a trailing slash', async () => {
    for (const p of ['/projects/car-price-predictor', '/projects/car-price-predictor/']) {
      const res = await get(p);
      expect(res.status, p).toBe(200);
      expect(await res.text()).toBe('PROJECT car-price-predictor');
    }
  });

  it('redirects the removed /contact and /status pages', async () => {
    const contact = await get('/contact', { redirect: 'manual' });
    expect(contact.status).toBe(308);
    expect(contact.headers.get('location')).toBe('/#contact');
    const status = await get('/status', { redirect: 'manual' });
    expect(status.status).toBe(308);
    expect(status.headers.get('location')).toBe('/info');
  });

  it('does not serve the admin in production: /admin is a real 404', async () => {
    for (const p of ['/admin', '/admin/login', '/admin/table/projects']) {
      expect((await get(p)).status, p).toBe(404);
    }
  });

  it('returns a real 404 for everything else, with the 404.html page as the body', async () => {
    for (const p of ['/nope', '/projects/unknown', '/projects/unknown/', '/projects/a/b', '/Status', '/assets/missing.js']) {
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
    expect(regex.test('/projects/car-price-predictor')).toBe(true);
    expect(regex.test('/projects')).toBe(false);
    expect(regex.test('/projects/a/b')).toBe(false);
  });

  it('does not take over the existing page rewrite', () => {
    const page = compileSource(vercelJson.rewrites.find((r) => r.source.startsWith('/:route')).source);
    expect(page.regex.test('/projects')).toBe(true);
    expect(page.regex.test('/projects/car-price-predictor')).toBe(false);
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
