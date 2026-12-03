// Fails the build if something that must never be published is in the content, public/ or dist/:
// a forbidden term, or a phone number. Runs with validate-content (content and public/) and in
// postbuild (dist/).
//
// The forbidden terms are not in the repository. They come from the environment variable
// CONTENT_FORBIDDEN_TERMS, one term per line (a CI secret). Whole words and phrases are matched,
// in any case: "Foo Bar" also matches "foo-bar" and "FOO_BAR", but not "foobar" or "foo barn".
// Without the variable the term scan is skipped with a warning; the phone-number scan always runs.
// A report names the file and line, never the term or the number.
import fs from 'node:fs';
import path from 'node:path';

export const TERMS_VARIABLE = 'CONTENT_FORBIDDEN_TERMS';

// Words are runs of letters and digits; everything else separates them.
const WORD = /[\p{L}\p{N}]+/gu;
const normalise = (term) => (term.toLowerCase().match(WORD) ?? []).join(' ');

// The terms of a multi-line string, each as its lowercased words joined by single spaces.
export const parseTerms = (value = '') => new Set(value.split(/\r?\n/).map(normalise).filter(Boolean));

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

export const findForbidden = (text, terms) => {
  if (!terms.size) return [];
  const longest = Math.max(...[...terms].map((t) => t.split(' ').length));
  const words = [...text.matchAll(WORD)].map((m) => ({ lower: m[0].toLowerCase(), start: m.index, end: m.index + m[0].length }));
  const found = [];
  for (let i = 0; i < words.length; i++) {
    let phrase = '';
    for (let n = 0; n < longest && i + n < words.length; n++) {
      phrase = n ? `${phrase} ${words[i + n].lower}` : words[i].lower;
      if (terms.has(phrase)) found.push({ index: words[i].start, length: words[i + n].end - words[i].start });
    }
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
const masked = (file, terms) =>
  findForbidden(file, terms).reduce((out, { index, length }) => out.slice(0, index) + '*'.repeat(length) + out.slice(index + length), file);

export const runGuard = ({ root, targets, terms = parseTerms(process.env[TERMS_VARIABLE]) }) => {
  const problems = [];
  const unchecked = [];
  let files = 0;
  for (const target of targets) {
    for (const abs of walk(path.join(root, target))) {
      const file = path.relative(root, abs).split(path.sep).join('/');
      if (TEST_FILE.test(file)) continue;
      const shown = masked(file, terms);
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
      report(findForbidden(text, terms), 'forbidden term');
      report(findPhones(text, file), 'looks like a phone number (10 or more digits)');
    }
  }
  return { problems, unchecked, files, terms: terms.size };
};

// For the build scripts: prints the result and says whether it passed.
export const checkGuard = (options, log = console) => {
  const { problems, unchecked, files, terms } = runGuard(options);
  if (!terms) {
    log.warn(`[content-guard] WARNING: ${TERMS_VARIABLE} is not set, so the forbidden-term scan is SKIPPED. Only phone numbers are checked.`);
  }
  for (const file of unchecked) log.warn(`[content-guard] not checked, read it yourself: ${file}`);
  if (problems.length) {
    log.error(`[content-guard] ${problems.length} problem(s):`);
    for (const p of problems) log.error(`  - ${p}`);
    return false;
  }
  const checked = terms ? `phone numbers and ${terms} forbidden term(s)` : 'phone numbers only';
  log.log(`[content-guard] ok: ${files} files in ${options.targets.join(', ')} (${checked})`);
  return true;
};
