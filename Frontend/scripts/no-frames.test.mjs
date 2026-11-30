import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(import.meta.dirname, '..');
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === 'node_modules' ? [] : walk(path.join(dir, e.name))) : [path.join(dir, e.name)]));

const csp = () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  return vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy').value;
};

describe('nothing on the site is framed', () => {
  it("the CSP says frame-src 'none', so a frame would be blocked anyway", () => {
    expect(csp()).toContain("frame-src 'none';");
  });

  it('no source file, page or public file creates a frame (iframe, frame, embed, object)', () => {
    const files = [
      path.join(root, 'index.html'),
      ...walk(path.join(root, 'src')).filter((f) => /\.(tsx?|jsx?|html)$/.test(f) && !/\.test\./.test(f) && !f.includes(`${path.sep}admin${path.sep}`)),
      ...walk(path.join(root, 'public')).filter((f) => /\.(html|svg)$/.test(f)),
    ];
    const offenders = files.filter((f) => /<(iframe|frame|frameset|embed|object)\b|createElement\(['"](iframe|embed|object)['"]\)/i.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('the Google Drive modal is gone, and no code mentions the Drive preview URL', () => {
    expect(fs.existsSync(path.join(root, 'src/ui/components/CertificateModal.tsx'))).toBe(false);
    const hits = walk(path.join(root, 'src'))
      .filter((f) => /\.(tsx?)$/.test(f) && !/\.test\./.test(f))
      .filter((f) => /replace\(\s*["']\/view["']\s*,\s*["']\/preview["']/.test(fs.readFileSync(f, 'utf8')));
    expect(hits.map((f) => path.relative(root, f))).toEqual([]);
  });

  it('the rest of the CSP is unchanged: scripts and connections stay on the same origin, framing of the site is refused', () => {
    const policy = csp();
    for (const part of ["default-src 'self'", "script-src 'self'", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "frame-ancestors 'none'"]) {
      expect(policy).toContain(part);
    }
  });
});
