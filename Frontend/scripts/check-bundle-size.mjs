// Postbuild guard for the size of the JavaScript the browser must download first.
//
//  - the entry chunk (the one dist/index.html loads) fails the build above 180 kB gzip and
//    warns above 175 kB. At the time the budget was set it was 170 kB.
//  - any other chunk (README text loaded on demand, later) fails above 60 kB gzip.
//  - no chunk of CODE may contain a markdown or HTML-sanitiser library: README text is rendered at
//    build time, so none of that code belongs in the browser. Only a chunk that is nothing but one
//    cached README file (per the build's module list) is exempt from this scan, never from the size limit.
// kB means 1000 bytes, like Vite's own report.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LIMITS = { entryFailKb: 180, entryWarnKb: 175, chunkFailKb: 60 };

// Strings that only appear in a bundle that includes one of the markdown / HTML-sanitising
// libraries. The first group are the package names (they survive in error messages and
// comments); the second are text those libraries carry in their code: hast-util-sanitize's
// default id prefix, parse5's error codes, unified's messages.
export const FORBIDDEN = [
  'micromark', 'mdast-util', 'hast-util', 'unified', 'remark-', 'rehype-', 'lowlight', 'highlight.js', 'dompurify', 'sanitize-html',
  'user-content-', 'missing-whitespace-between-attributes', 'abrupt-closing-of-empty-comment', 'Cannot `process` without `parser`',
];

// A cached README is DATA: its HTML can say anything, including the word "unified". A chunk is
// treated as data only when the build's own record of its contents (.build/chunk-modules.json,
// written by the chunk-modules plugin in vite.config.ts) says it holds exactly one module and that
// module is a src/generated/readmes/*.json file. The entry chunk, and any chunk with a code module
// in it, is never exempt, whatever text it contains. Data chunks are still held to the size limit.
export const README_DATA_MODULE = /^src\/generated\/readmes\/[^/]+\.json$/;
export const isReadmeDataChunk = (modules) => Array.isArray(modules) && modules.length === 1 && README_DATA_MODULE.test(modules[0]);

const gzipKb = (buf) => zlib.gzipSync(buf, { level: 9 }).length / 1000;

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

// The entry chunk is the module script that index.html loads.
export const entryChunkOf = (html) => {
  for (const tag of html.match(/<script\b[^>]*>/g) ?? []) {
    if (!/\btype="module"/.test(tag)) continue;
    const src = /\bsrc="\/?([^"]+\.m?js)"/.exec(tag)?.[1];
    if (src) return src;
  }
  return null;
};

// {file: [source files]} written by the build, or null when there is none.
export const readChunkModules = (file) => {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/**
 * `chunkModules` maps each chunk (as "assets/x.js") to the source files in it. Without it nothing
 * is exempt: every chunk is scanned for libraries.
 * @returns {{ errors: string[], warnings: string[], report: string[] }}
 */
export const checkBundleSize = (distDir, limits = LIMITS, { chunkModules = null } = {}) => {
  const errors = [];
  const warnings = [];
  const report = [];
  const indexHtml = path.join(distDir, 'index.html');
  const entry = fs.existsSync(indexHtml) ? entryChunkOf(fs.readFileSync(indexHtml, 'utf8')) : null;
  if (!entry) {
    errors.push('dist/index.html does not load a module script, so the entry chunk cannot be found');
    return { errors, warnings, report };
  }

  const assets = path.join(distDir, 'assets');
  const chunks = fs.existsSync(assets) ? walk(assets).filter((f) => /\.m?js$/.test(f)) : [];
  for (const file of chunks) {
    const rel = path.relative(distDir, file).split(path.sep).join('/');
    const buf = fs.readFileSync(file);
    const kb = gzipKb(buf);
    const isEntry = rel === entry;
    report.push(`${rel}: ${(buf.length / 1000).toFixed(2)} kB, ${kb.toFixed(2)} kB gzip${isEntry ? ' (entry)' : ''}`);

    if (isEntry) {
      if (kb > limits.entryFailKb) errors.push(`${rel}: entry chunk is ${kb.toFixed(2)} kB gzip, over the ${limits.entryFailKb} kB limit`);
      else if (kb > limits.entryWarnKb) warnings.push(`${rel}: entry chunk is ${kb.toFixed(2)} kB gzip, close to the ${limits.entryFailKb} kB limit (warns above ${limits.entryWarnKb})`);
    } else if (kb > limits.chunkFailKb) {
      errors.push(`${rel}: chunk is ${kb.toFixed(2)} kB gzip, over the ${limits.chunkFailKb} kB limit`);
    }

    const text = buf.toString('utf8');
    if (!isEntry && isReadmeDataChunk(chunkModules?.[rel])) continue; // cached README text, not code
    for (const name of FORBIDDEN) {
      if (text.includes(name)) errors.push(`${rel}: contains "${name}" (a markdown or sanitiser library must not ship to the browser)`);
    }
  }
  if (!chunks.some((f) => path.relative(distDir, f).split(path.sep).join('/') === entry)) {
    errors.push(`the entry chunk ${entry} named in dist/index.html does not exist`);
  }
  return { errors, warnings, report };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { errors, warnings, report } = checkBundleSize(path.join(root, 'dist'), LIMITS, { chunkModules: readChunkModules(path.join(root, '.build/chunk-modules.json')) });
  for (const line of report) console.log(`[check-bundle-size] ${line}`);
  for (const w of warnings) console.warn(`[check-bundle-size] warning: ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`[check-bundle-size] ${e}`);
    process.exit(1);
  }
  console.log('[check-bundle-size] ok');
}
