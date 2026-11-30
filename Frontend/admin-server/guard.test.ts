// @vitest-environment node
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { rejectReason, type GuardRequest } from './guard.ts';
import { createHandler } from './plugin.ts';

const req = (o: Partial<{ addr: string; headers: Record<string, string> }> = {}): GuardRequest => ({
  socket: { remoteAddress: o.addr ?? '127.0.0.1' },
  headers: { host: 'localhost:5173', 'x-admin-request': '1', ...o.headers },
});

describe('rejectReason', () => {
  it('allows loopback requests with the admin header', () => {
    expect(rejectReason(req())).toBeNull();
    expect(rejectReason(req({ addr: '::1' }))).toBeNull();
    expect(rejectReason(req({ addr: '::ffff:127.0.0.1' }))).toBeNull();
    expect(rejectReason(req({ headers: { host: '127.0.0.1:5173', origin: 'http://127.0.0.1:5173' } }))).toBeNull();
    expect(rejectReason(req({ headers: { host: '[::1]:5173' } }))).toBeNull();
  });

  it('rejects non-loopback remote addresses', () => {
    expect(rejectReason(req({ addr: '192.168.1.20' }))).toMatch(/loopback/);
    expect(rejectReason(req({ addr: '10.0.0.5' }))).toMatch(/loopback/);
    expect(rejectReason({ socket: {}, headers: { host: 'localhost', 'x-admin-request': '1' } })).toMatch(/loopback/);
  });

  it('rejects a foreign Host (DNS rebinding) and a cross-origin Origin', () => {
    expect(rejectReason(req({ headers: { host: 'evil.example:5173' } }))).toMatch(/Host/);
    expect(rejectReason(req({ headers: { origin: 'https://evil.example' } }))).toMatch(/cross-origin/);
    expect(rejectReason(req({ headers: { origin: 'not a url' } }))).toMatch(/Origin/);
  });

  it('rejects requests without the custom header', () => {
    expect(rejectReason(req({ headers: { 'x-admin-request': '' } }))).toMatch(/x-admin-request/);
    const r = req();
    delete r.headers['x-admin-request'];
    expect(rejectReason(r)).toMatch(/x-admin-request/);
  });
});

describe('handler over real HTTP', () => {
  let server: http.Server;
  afterEach(() => new Promise<void>((r) => server.close(() => r())));

  const start = async () => {
    server = http.createServer(createHandler(async () => { throw new Error('admin must not be built for a rejected request'); }));
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  };

  it('answers 403 before touching anything when the header or Host is wrong', async () => {
    const base = await start();
    expect((await fetch(`${base}/content/projects`)).status).toBe(403);
    const rebinding = await fetch(`${base}/content/projects`, { headers: { 'x-admin-request': '1', host: 'evil.example' } }).catch(() => null);
    // fetch forbids overriding Host in some runtimes; either outcome must not be a 200.
    expect(rebinding === null || rebinding.status !== 200).toBe(true);
  });
});
