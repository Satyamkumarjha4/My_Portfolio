// Fails the build if something that must never be published is in the content, public/ or dist/:
// a forbidden term, or a phone number. Runs with validate-content (content and public/) and in
// postbuild (dist/).
//
// The forbidden terms are stored only as SHA-256 hashes of the lowercased words. Every word of a
// scanned text, and every pair of neighbouring words, is hashed and compared. To add a term:
//   node -e "console.log(require('crypto').createHash('sha256').update('the term').digest('hex'))"
// A report names the file and line, never the term or the number.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

export const FORBIDDEN_HASHES = new Set([
  '7c16e5ae869b5bcb80dccb52a7a6ff632019e5767996788f3a2083c6e62a376c',
  'd64666e3d00976b1b2dc2e69923171837838bfe782cb37be2b2a556cfe612e17',
  'eb070bcd558c431247a91806eb17334b18d9bae30a33962857a66349e00ae2b1',
  'd400ead28db31f3be24849dddabaa5bc9f03ecf02604b1fc441e6dfe6fb4225b',
  'db8f2441cdb688013ed3100a3b75984c4c9faa8250225a392b7b55229e184769',
  '85262adf74518bbb70c7cb94cd6159d91669e5a81edf1efebd543eadbda9fa2b',
]);

export const CONTENT_TARGETS = ['src/content', 'src/config', 'src/generated', 'index.html', 'public'];
export const DIST_TARGETS = ['dist'];

// Not text, so not readable here. PDFs are reported as unchecked, since they can hold text.
const BINARY = /\.(png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf|mp4|webm|zip|gz|br|pdf)$/i;
const TEST_FILE = /\.test\.[cm]?[jt]sx?$/;

// Long digit runs that are not phone numbers. Each is as narrow as it can be:
// record ids,
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi;
// SVG drawing data (path "d", "points", "viewBox"), in markup and in compiled icons,
const SVG_DATA =
  /(?<![\w$-])(?:d\s*[:=]\s*(["'`])[Mm][MmLlHhVvCcSsQqTtAaZz\d\s,.eE+-]*\1|points\s*[:=]\s*(["'`])[\d\s,.-]*\2|viewBox\s*[:=]\s*(["'`])\s*-?\d+(?:\.\d+)?(?:[\s,]+-?\d+(?:\.\d+)?){3}\s*\3)/g;
const SVG_FILES = /\.(svg|html|js)$/i;
// and these integer constants (bit masks, largest z-index) in the built JavaScript and CSS only.
const BUILD_CONSTANTS = new Set(['1073741823', '1073741824', '1206910976', '1206910978', '2147483647']);
const BUILD_FILES = /^dist\/.*\.(js|css)$/;

// 10 or more digits, with any spaces, "+", "-" and brackets between them.
const PHONE = /[+([]?\d(?:[ \t +()[\]-]*\d){9,}/g;

const lineOf = (text, index) => text.slice(0, index).split('\n').length;
// Blanks a stretch out without moving anything, so line numbers stay right.
const blank = (match) => match.replace(/[^\n]/g, '_');

export const findForbidden = (text, hashes = FORBIDDEN_HASHES, cache = new Map()) => {
  const isForbidden = (phrase) => {
    let hit = cache.get(phrase);
    if (hit === undefined) cache.set(phrase, (hit = hashes.has(createHash('sha256').update(phrase).digest('hex'))));
    return hit;
  };
  const found = [];
  let previous = null;
  for (const { 0: word, index } of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    const lower = word.toLowerCase();
    if (isForbidden(lower)) found.push({ index, length: word.length });
    if (previous && isForbidden(`${previous.lower} ${lower}`)) found.push({ index: previous.index, length: index + word.length - previous.index });
    previous = { lower, index };
  }
  return found;
};

// `file` is the path inside the project, with "/"; it decides which exemptions apply.
export const findPhones = (text, file = '') => {
  let rest = text.replace(UUID, blank);
  if (SVG_FILES.test(file)) rest = rest.replace(SVG_DATA, blank);
  const constants = BUILD_FILES.test(file) ? BUILD_CONSTANTS : new Set();
  return [...rest.matchAll(PHONE)].filter((m) => !constants.has(m[0])).map((m) => ({ index: m.index, length: m[0].length }));
};

const walk = (abs) => {
  if (!fs.existsSync(abs)) return [];
  if (!fs.statSync(abs).isDirectory()) return [abs];
  return fs.readdirSync(abs).sort().flatMap((entry) => walk(path.join(abs, entry)));
};

// Hides any forbidden term in a file's own name before it is printed.
const masked = (file, hashes, cache) =>
  findForbidden(file, hashes, cache).reduce((out, { index, length }) => out.slice(0, index) + '*'.repeat(length) + out.slice(index + length), file);

export const runGuard = ({ root, targets, hashes = FORBIDDEN_HASHES }) => {
  const problems = [];
  const unchecked = [];
  const cache = new Map();
  let files = 0;
  for (const target of targets) {
    for (const abs of walk(path.join(root, target))) {
      const file = path.relative(root, abs).split(path.sep).join('/');
      if (TEST_FILE.test(file)) continue;
      const shown = masked(file, hashes, cache);
      if (shown !== file) problems.push(`${shown}: forbidden term in the file name`);
      if (BINARY.test(file)) {
        if (/\.pdf$/i.test(file)) unchecked.push(shown);
        continue;
      }
      files++;
      const text = fs.readFileSync(abs, 'utf8');
      const report = (found, what) => {
        for (const line of new Set(found.map((f) => lineOf(text, f.index)))) problems.push(`${shown}:${line}: ${what}`);
      };
      report(findForbidden(text, hashes, cache), 'forbidden term');
      report(findPhones(text, file), 'looks like a phone number (10 or more digits)');
    }
  }
  return { problems, unchecked, files };
};

// For the build scripts: prints the result and says whether it passed.
export const checkGuard = (options, log = console) => {
  const { problems, unchecked, files } = runGuard(options);
  for (const file of unchecked) log.warn(`[content-guard] not checked, read it yourself: ${file}`);
  if (problems.length) {
    log.error(`[content-guard] ${problems.length} problem(s):`);
    for (const p of problems) log.error(`  - ${p}`);
    return false;
  }
  log.log(`[content-guard] ok: ${files} files in ${options.targets.join(', ')}`);
  return true;
};
