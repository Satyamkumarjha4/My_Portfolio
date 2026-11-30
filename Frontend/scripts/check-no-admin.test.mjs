import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ADMIN_SENTINEL, checkNoAdmin } from './check-no-admin.mjs';

const dirs = [];
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

const dist = (files) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
  dirs.push(dir);
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), body);
  }
  return dir;
};

describe('checkNoAdmin', () => {
  it('passes on clean output, including prose that mentions the admin', () => {
    const d = dist({
      'index.html': '<p>I built an admin panel for editing this site locally.</p>',
      'assets/index-abc.js': 'console.log("Admin Panel", "AdminDashboard")',
      'assets/logo.png': `binary ${ADMIN_SENTINEL}`, // not a text file: ignored
    });
    expect(checkNoAdmin(d)).toEqual([]);
  });

  it.each([ADMIN_SENTINEL, '__admin', 'X-Admin-Request'])('fails when a bundle contains "%s"', (marker) => {
    const d = dist({ 'assets/index-abc.js': `fetch("/${marker}/x")` });
    expect(checkNoAdmin(d)).toEqual([`assets/index-abc.js: contains "${marker}"`]);
  });

  it('fails on an Admin-*.js chunk even if it has no marker', () => {
    const d = dist({ 'assets/Admin-CHvfDi0Y.js': 'export default 1' });
    expect(checkNoAdmin(d)).toEqual(['assets/Admin-CHvfDi0Y.js: admin chunk file']);
  });

  it('looks in html, css, json and nested folders too', () => {
    const d = dist({ 'about/index.html': '__admin', 'assets/a.css': '/* X-Admin-Request */', 'x/y/data.json': `"${ADMIN_SENTINEL}"` });
    expect(checkNoAdmin(d)).toHaveLength(3);
  });
});
