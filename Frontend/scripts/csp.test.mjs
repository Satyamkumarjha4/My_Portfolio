import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { cspOf, inlineScripts, missingScriptHashes, scriptHash } from './csp.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

describe('inline scripts and the CSP', () => {
  it('finds the scripts a browser runs, not JSON-LD, not external ones', () => {
    const html = `<script>a()</script><script type="module" src="/x.js"></script>
      <script type="application/ld+json">{"a":1}</script><script id="x">b()</script>`;
    expect(inlineScripts(html)).toEqual(['a()', 'b()']);
  });

  it('hashes a script the way a CSP expects it', () => {
    // echo -n 'alert(1)' | openssl dgst -sha256 -binary | base64
    expect(scriptHash('alert(1)')).toBe("'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  });

  it('reports a script whose hash script-src does not list', () => {
    const csp = `default-src 'self'; script-src 'self' ${scriptHash('ok()')}; style-src 'self'`;
    expect(missingScriptHashes('<script>ok()</script>', csp)).toEqual([]);
    expect(missingScriptHashes('<script>changed()</script>', csp)).toEqual([scriptHash('changed()')]);
  });

  it('vercel.json allows the theme script of index.html, and no other inline script', () => {
    const csp = cspOf(JSON.parse(read('vercel.json')));
    const html = read('index.html');
    expect(inlineScripts(html)).toHaveLength(1);
    expect(missingScriptHashes(html, csp)).toEqual([]);
    expect(csp).toMatch(/script-src 'self' 'sha256-[A-Za-z0-9+/=]+';/);
  });
});
