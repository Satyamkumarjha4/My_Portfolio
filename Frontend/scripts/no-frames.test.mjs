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

// The one frame the site may show: a project's demo video, from youtube-nocookie.com, put in only
// when the visitor clicks Play (src/ui/components/casefile/VideoFacade.tsx).
const VIDEO = 'src/ui/components/casefile/VideoFacade.tsx';

describe('nothing on the site is framed but a demo video the visitor asked for', () => {
  it('the CSP allows frames from youtube-nocookie.com and nowhere else', () => {
    const frameSrc = csp().split(';').map((d) => d.trim()).find((d) => d.startsWith('frame-src'));
    expect(frameSrc).toBe('frame-src https://www.youtube-nocookie.com');
  });

  it('no source file, page or public file creates a frame (iframe, frame, embed, object), except the video facade', () => {
    const files = [
      path.join(root, 'index.html'),
      ...walk(path.join(root, 'src')).filter((f) => /\.(tsx?|jsx?|html)$/.test(f) && !/\.test\./.test(f) && !f.includes(`${path.sep}admin${path.sep}`)),
      ...walk(path.join(root, 'public')).filter((f) => /\.(html|svg)$/.test(f)),
    ];
    const offenders = files.filter((f) => /<(iframe|frame|frameset|embed|object)\b|createElement\(['"](iframe|embed|object)['"]\)/i.test(fs.readFileSync(f, 'utf8')));
    expect(offenders.map((f) => path.relative(root, f).split(path.sep).join('/'))).toEqual([VIDEO]);
  });

  it('the video facade frames only youtube-nocookie.com, and only after the click', () => {
    const code = fs.readFileSync(path.join(root, VIDEO), 'utf8');
    const sources = [...code.matchAll(/https?:\/\/[^\s"'`/]+/g)].map((m) => m[0]);
    expect(new Set(sources)).toEqual(new Set(['https://www.youtube-nocookie.com']));
    expect(code).toMatch(/\{playing \? \(\s*<iframe/);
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
