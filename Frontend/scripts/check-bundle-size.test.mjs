import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import { checkBundleSize, entryChunkOf, FORBIDDEN, LIMITS, README_DATA_MARKER } from './check-bundle-size.mjs';

const dirs = [];
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop(), { recursive: true, force: true });
});

// Bytes that gzip to about `kb` kB (random data does not compress).
const noise = (kb) => crypto.randomBytes(Math.round(kb * 1000));

const makeDist = ({ entryKb = 10, chunks = {}, html } = {}) => {
  const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'bundle-'));
  dirs.push(dist);
  fs.mkdirSync(path.join(dist, 'assets'));
  fs.writeFileSync(path.join(dist, 'assets/index-abc.js'), noise(entryKb));
  fs.writeFileSync(path.join(dist, 'index.html'), html ?? '<script type="module" crossorigin src="/assets/index-abc.js"></script>');
  for (const [name, body] of Object.entries(chunks)) fs.writeFileSync(path.join(dist, 'assets', name), body);
  return dist;
};

describe('checkBundleSize', () => {
  it('passes a small bundle and reports the sizes', () => {
    const { errors, warnings, report } = checkBundleSize(makeDist());
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
    expect(report[0]).toMatch(/^assets\/index-abc\.js: .* kB gzip \(entry\)$/);
  });

  it('has the limits from the plan: fail above 180, warn above 175, other chunks 60', () => {
    expect(LIMITS).toEqual({ entryFailKb: 180, entryWarnKb: 175, chunkFailKb: 60 });
  });

  it('fails when the entry chunk is over the limit', () => {
    const { errors } = checkBundleSize(makeDist({ entryKb: 12 }), { ...LIMITS, entryFailKb: 10, entryWarnKb: 8 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/entry chunk is .* kB gzip, over the 10 kB limit/);
  });

  it('only warns between the warning and the failure limit', () => {
    const { errors, warnings } = checkBundleSize(makeDist({ entryKb: 12 }), { ...LIMITS, entryFailKb: 100, entryWarnKb: 8 });
    expect(errors).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toMatch(/close to the 100 kB limit/);
  });

  it('fails when another chunk is over its limit, and passes a small one', () => {
    const big = checkBundleSize(makeDist({ chunks: { 'readme-1.js': noise(9) } }), { ...LIMITS, chunkFailKb: 5 });
    expect(big.errors).toHaveLength(1);
    expect(big.errors[0]).toMatch(/assets\/readme-1\.js: chunk is .* over the 5 kB limit/);
    expect(checkBundleSize(makeDist({ chunks: { 'readme-1.js': 'export default "<p>hi</p>"' } })).errors).toEqual([]);
  });

  it.each(FORBIDDEN)('fails when a chunk mentions %s', (name) => {
    const entry = checkBundleSize(makeDist({ chunks: { 'other.js': `var a="${name}";` } }));
    expect(entry.errors).toEqual([`assets/other.js: contains "${name}" (a markdown or sanitiser library must not ship to the browser)`]);
  });

  it('is a plain text search: HTML with hljs classes is fine, but any code mentioning a library name is flagged', () => {
    expect(checkBundleSize(makeDist({ chunks: { 'readme.js': 'export default "<span class=hljs-keyword>x</span>"' } })).errors).toEqual([]);
    const { errors } = checkBundleSize(makeDist({ chunks: { 'ok.js': 'function unifiedField(){return "<p class=hljs-keyword>"}' } }));
    expect(errors).toEqual(['assets/ok.js: contains "unified" (a markdown or sanitiser library must not ship to the browser)']);
  });

  it('fails when index.html loads no module script, or the file is missing', () => {
    expect(checkBundleSize(makeDist({ html: '<html></html>' })).errors[0]).toMatch(/entry chunk cannot be found/);
    expect(checkBundleSize(makeDist({ html: '<script type="module" src="/assets/gone.js"></script>' })).errors.join()).toMatch(/gone\.js named in dist\/index\.html does not exist/);
  });
});

describe('cached README chunks', () => {
  const readmeChunk = (text) => `const e={"$generated":"${README_DATA_MARKER} (npm run readmes). Do not edit by hand.",html:"${text}"};export{e as default};`;

  it('may talk about anything (a README that says "unified" or "rehype-" is not a library)', () => {
    const { errors } = checkBundleSize(makeDist({ chunks: { 'movie-buddy-abc.js': readmeChunk('<p>a unified view, built with rehype-raw and micromark</p>') } }));
    expect(errors).toEqual([]);
  });

  it('are still held to the size limit', () => {
    const { errors } = checkBundleSize(makeDist({ chunks: { 'big-abc.js': Buffer.concat([Buffer.from(readmeChunk('x')), noise(9)]) } }), { ...LIMITS, chunkFailKb: 5 });
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/chunk is .* over the 5 kB limit/);
  });

  it('do not excuse the entry chunk: it can never carry the marker to hide a library', () => {
    const dist = makeDist();
    fs.writeFileSync(path.join(dist, 'assets/index-abc.js'), `/*${README_DATA_MARKER}*/ var a="unified";`);
    expect(checkBundleSize(dist).errors.join()).toMatch(/contains "unified"/);
  });

  it('a code chunk without the marker is scanned as before', () => {
    expect(checkBundleSize(makeDist({ chunks: { 'code.js': 'var a="rehype-raw";' } })).errors[0]).toMatch(/contains "rehype-"/);
  });
});

describe('the library scan covers the real README pipeline', () => {
  // Each library, as installed, must carry at least one string the scan looks for. If a future
  // version drops them all, this fails and the list needs new signatures.
  const root = path.resolve(import.meta.dirname, '..');
  const source = (pkg, rel) => fs.readFileSync(path.join(root, 'node_modules', pkg, rel), 'utf8');
  const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : /\.(js|mjs)$/.test(e.name) ? [path.join(dir, e.name)] : []));
  const allCode = (pkg) => walk(path.join(root, 'node_modules', pkg, 'lib')).map((f) => fs.readFileSync(f, 'utf8')).join('\n');

  it.each([
    ['unified', () => allCode('unified')],
    ['micromark', () => allCode('micromark')],
    ['hast-util-sanitize', () => allCode('hast-util-sanitize')],
    ['rehype-sanitize', () => source('rehype-sanitize', 'index.js') + allCode('rehype-sanitize')],
    ['parse5', () => walk(path.join(root, 'node_modules/parse5/dist')).map((f) => fs.readFileSync(f, 'utf8')).join('\n')],
    ['lowlight', () => allCode('lowlight')],
    ['remark-parse', () => allCode('remark-parse')],
  ])('%s contains a string the scan would catch', (_name, read) => {
    const code = read();
    expect(FORBIDDEN.some((sig) => code.includes(sig)), _name).toBe(true);
  });
});

describe('entryChunkOf', () => {
  it('finds the module script, whatever order its attributes are in', () => {
    expect(entryChunkOf('<script type="module" crossorigin src="/assets/index-X.js"></script>')).toBe('assets/index-X.js');
    expect(entryChunkOf('<script src="/assets/a.js" type="module"></script>')).toBe('assets/a.js');
    expect(entryChunkOf('<script src="/analytics.js"></script><script type="module" src="/assets/b.js"></script>')).toBe('assets/b.js');
    expect(entryChunkOf('<html></html>')).toBeNull();
  });
});
