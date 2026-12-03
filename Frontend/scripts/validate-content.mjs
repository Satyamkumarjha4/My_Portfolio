// Prebuild step: validates the content JSON files in src/content/ so a bad edit fails the
// build instead of shipping a broken page.
//
//  - every file exists, is valid JSON and matches its zod schema (src/content/schema.ts)
//  - ids are unique within each file
//  - every image path starting with "/" (project imageUrl, achievement certificate)
//    exists in public/
//  - when run as a script: no forbidden term or phone number in the content or public/
//    (scripts/content-guard.mjs; postbuild runs the same check on dist/)
//
// The checks live in src/content/validate.ts (shared with the dev admin server). It is
// TypeScript; Node loads it directly via built-in type stripping (Node >= 22.18).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CONTENT_TARGETS, checkGuard } from './content-guard.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
export const CONTENT_DIR = path.resolve(here, '../src/content');
export const PUBLIC_DIR = path.resolve(here, '../public');

const loadModules = async () => {
  try {
    return await import('../src/content/validate.ts');
  } catch (err) {
    if (err?.code === 'ERR_UNKNOWN_FILE_EXTENSION') {
      throw new Error(`Node ${process.version} cannot load TypeScript directly. Use Node >= 22.18 (see "engines" in package.json).`);
    }
    throw err;
  }
};

// Is public/<ref> an existing file? Refs that resolve outside public/ count as missing.
export const publicFileExists = (publicDir, ref) => {
  const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
  const abs = path.resolve(publicDir, `.${clean}`);
  if (abs !== publicDir && !abs.startsWith(publicDir + path.sep)) return false;
  return fs.existsSync(abs) && fs.statSync(abs).isFile();
};

/**
 * @returns {Promise<{ errors: string[], counts: Record<string, number> }>}
 */
export const validateContent = async ({ contentDir = CONTENT_DIR, publicDir = PUBLIC_DIR } = {}) => {
  const { CONTENT_NAMES, checkContent, checkCrossContent } = await loadModules();
  const errors = [];
  const counts = {};
  const valid = {};

  for (const name of CONTENT_NAMES) {
    const file = `${name}.json`;
    let raw;
    try {
      raw = fs.readFileSync(path.join(contentDir, file), 'utf8');
    } catch {
      errors.push(`${file}: file not found`);
      continue;
    }
    let data;
    try {
      data = JSON.parse(raw);
    } catch (err) {
      errors.push(`${file}: invalid JSON (${err.message})`);
      continue;
    }
    const problems = checkContent(name, data, (ref) => publicFileExists(publicDir, ref));
    errors.push(...problems);
    if (!problems.length) {
      counts[name] = data.length;
      valid[name] = data;
    }
  }
  if (valid.timeline && valid.work) errors.push(...checkCrossContent({ timeline: valid.timeline, work: valid.work }));
  return { errors, counts };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  try {
    const { errors, counts } = await validateContent();
    if (errors.length) {
      console.error(`[validate-content] ${errors.length} problem(s):`);
      for (const e of errors) console.error(`  - ${e}`);
      process.exit(1);
    }
    console.log(`[validate-content] ok: ${Object.entries(counts).map(([k, v]) => `${k}=${v}`).join(' ')}`);
    if (!checkGuard({ root: path.resolve(here, '..'), targets: CONTENT_TARGETS })) process.exit(1);
  } catch (err) {
    console.error(`[validate-content] ${err.message}`);
    process.exit(1);
  }
}
