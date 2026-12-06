// @vitest-environment node
// The admin API's server-side checks, over real HTTP: every route that reads or writes refuses a
// request that does not pass the guard (no browser page can make one that does), uploads and changes
// are rate limited, and errors reach the browser without paths or stack traces.
import http from 'node:http';
import os from 'node:os';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminError } from './errors.ts';
import { createHandler, scrub, type HandlerOptions } from './plugin.ts';
import type { Admin } from './publish.ts';

let server: http.Server | null = null;
afterEach(() => new Promise<void>((r) => (server ? server.close(() => r()) : r())));

const start = async (admin: Partial<Admin>, opts: HandlerOptions = {}) => {
  const getAdmin = vi.fn(async () => ({ config: { repoRoot: '/work/repo', publicDir: '/work/repo/Frontend/public' }, ...admin }) as unknown as Admin);
  server = http.createServer(createHandler(getAdmin, { log: () => undefined, ...opts }));
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', r));
  return { base: `http://127.0.0.1:${(server!.address() as AddressInfo).port}`, getAdmin };
};

const ok = { 'x-admin-request': '1', 'content-type': 'application/json' };
const post = (base: string, path: string, body: unknown = {}, headers: Record<string, string> = ok) =>
  fetch(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });

const WRITES = ['/content/site/publish', '/content/projects/preview', '/upload-image', '/upload-photo', '/upload-resume', '/undo-last', '/pull', '/refresh-readmes'];

describe('the admin API refuses unauthenticated writes, on the server', () => {
  it('answers 403 to every write without the admin header, and to a cross-site Origin, before it does anything', async () => {
    const publish = vi.fn();
    const { base, getAdmin } = await start({ publish });
    for (const path of WRITES) {
      expect((await post(base, path, {}, { 'content-type': 'application/json' })).status, path).toBe(403);
      expect((await post(base, path, {}, { ...ok, origin: 'https://evil.example' })).status, path).toBe(403);
    }
    expect((await fetch(`${base}/content/site`)).status).toBe(403);
    expect(getAdmin).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });
});

describe('rate limits', () => {
  it('refuses the upload after the limit within the window, with Retry-After, and allows it again later', async () => {
    let t = 0;
    const { base } = await start({}, { limits: { upload: 2, write: 5, windowMs: 60_000 }, now: () => t });
    expect((await post(base, '/upload-image')).status).toBe(400); // refused for its body, but counted
    expect((await post(base, '/upload-image')).status).toBe(400);
    const third = await post(base, '/upload-image');
    expect(third.status).toBe(429);
    expect(third.headers.get('retry-after')).toBe('60');
    expect((await third.json()).error).toMatch(/Too many uploads/);
    t = 61_000;
    expect((await post(base, '/upload-image')).status).toBe(400);
  });

  it('limits publishing separately from uploads, and leaves reading alone', async () => {
    const publish = vi.fn(async () => ({ sha: 'x', commitUrl: null, paths: [] }));
    const read = vi.fn(async () => ({ items: [], baseHash: 'h' }));
    const { base } = await start({ publish, read } as Partial<Admin>, { limits: { upload: 1, write: 1, windowMs: 60_000 }, now: () => 0 });
    expect((await post(base, '/content/projects/publish')).status).toBe(200);
    expect((await post(base, '/content/projects/publish')).status).toBe(429);
    for (let i = 0; i < 5; i++) expect((await fetch(`${base}/content/projects`, { headers: ok })).status).toBe(200);
  });
});

describe('errors', () => {
  it('say what went wrong without the machine’s paths', async () => {
    const home = os.homedir();
    const { base } = await start({
      publish: async () => {
        throw new AdminError(`EACCES: permission denied, open '/work/repo/Frontend/src/content/site.json' (${home}/x)`, { status: 500, step: 'write', details: { file: '/work/repo/Frontend/x' } });
      },
    });
    const res = await post(base, '/content/site/publish');
    const body = await res.json();
    expect(res.status).toBe(500);
    expect(body.error).toBe(`EACCES: permission denied, open './Frontend/src/content/site.json' (~/x)`);
    expect(body.details).toEqual({ file: './Frontend/x' });
    expect(JSON.stringify(body)).not.toContain('/work/repo');
  });

  it('give no stack trace or message for an unexpected error, only that the terminal has it', async () => {
    const log = vi.fn();
    const { base } = await start(
      {
        read: async () => {
          throw new TypeError(`Cannot read properties of undefined at ${os.homedir()}/secret/file.ts:12:3`);
        },
      },
      { log }
    );
    const res = await fetch(`${base}/content/projects`, { headers: ok });
    const text = await res.text();
    expect(res.status).toBe(500);
    expect(text).not.toMatch(/TypeError|secret|file\.ts|at /);
    expect(JSON.parse(text).error).toMatch(/terminal/);
    expect(log).toHaveBeenCalledOnce();
  });

  it('scrub() replaces the longest root first', () => {
    expect(scrub('/a/b/c and /a/b and /a/bc', ['/a', '/a/b'])).toBe('./c and . and ./bc');
  });
});
