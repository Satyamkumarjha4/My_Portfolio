// Postbuild guard: the local admin must never reach a production build. It scans dist/ and
// fails if any admin marker is found:
//   - ADMIN_SENTINEL (exported from src/admin/api.ts and referenced by admin code, so any
//     admin module that leaks into a bundle carries it)
//   - the dev API prefix "__admin" and its request header "X-Admin-Request"
//   - an "Admin-*.js" chunk (the lazy admin route)
// Prose such as "admin panel" is fine, so the public site can talk about the admin.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const ADMIN_SENTINEL = 'ADMIN_ONLY_SENTINEL_7f3c9e1b';
export const MARKERS = [ADMIN_SENTINEL, '__admin', 'X-Admin-Request'];
const TEXT_EXT = new Set(['.js', '.mjs', '.css', '.html', '.txt', '.xml', '.json', '.map', '.svg']);
const ADMIN_CHUNK = /^Admin[-.].*\.(m?js|css)$/i;

const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));

/** @returns {string[]} one problem per offending file/marker; empty when dist/ is clean */
export const checkNoAdmin = (distDir) => {
  const problems = [];
  for (const file of walk(distDir)) {
    const rel = path.relative(distDir, file);
    if (ADMIN_CHUNK.test(path.basename(file))) problems.push(`${rel}: admin chunk file`);
    if (!TEXT_EXT.has(path.extname(file).toLowerCase())) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const marker of MARKERS) if (text.includes(marker)) problems.push(`${rel}: contains "${marker}"`);
  }
  return problems;
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
  const problems = checkNoAdmin(dist);
  if (problems.length) {
    console.error('[check-no-admin] the local admin leaked into dist/:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log('[check-no-admin] ok: no admin code in dist/');
}
