// Postbuild guard for the size of the JavaScript the browser must download first.
//
//  - the entry chunk (the one dist/index.html loads) fails the build above 180 kB gzip and
//    warns above 175 kB. At the time the budget was set it was 170 kB.
//  - any other chunk (README text loaded on demand, later) fails above 60 kB gzip.
//  - no chunk may contain a markdown or HTML-sanitiser library: README text is rendered at build
//    time, so none of that code belongs in the browser.
// kB means 1000 bytes, like Vite's own report.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LIMITS = { entryFailKb: 180, entryWarnKb: 175, chunkFailKb: 60 };

// Names that only appear in a bundle that includes one of these libraries.
export const FORBIDDEN = ['micromark', 'mdast-util', 'hast-util', 'unified', 'remark-', 'rehype-', 'lowlight', 'highlight.js', 'dompurify', 'sanitize-html'];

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

/** @returns {{ errors: string[], warnings: string[], report: string[] }} */
export const checkBundleSize = (distDir, limits = LIMITS) => {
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
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const { errors, warnings, report } = checkBundleSize(dist);
  for (const line of report) console.log(`[check-bundle-size] ${line}`);
  for (const w of warnings) console.warn(`[check-bundle-size] warning: ${w}`);
  if (errors.length) {
    for (const e of errors) console.error(`[check-bundle-size] ${e}`);
    process.exit(1);
  }
  console.log('[check-bundle-size] ok');
}
