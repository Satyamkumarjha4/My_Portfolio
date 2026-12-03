// Runs after `vite build` (npm postbuild): generates the files that depend on the site URL
// (VITE_SITE_URL) so no URL is hardcoded in public/, writes the static HTML of every route
// (one per project, too), and runs the guards on what was built.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { resolveSiteUrl } from './site-url.mjs';
import { writeSeoFiles } from './seo-files.mjs';
import { writeRoutePages } from './route-pages.mjs';
import { checkBundleSize, LIMITS, readChunkModules } from './check-bundle-size.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const env = loadEnv('production', root, 'VITE_');
const siteUrl = resolveSiteUrl(process.env.VITE_SITE_URL ?? env.VITE_SITE_URL);
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const pages = readJson('src/config/pages.json');
const projects = readJson('src/content/projects.json');

// The same module the browser uses (usePageMeta) decides every route's title, description and image.
const [{ routeMeta }, { sortProjects }] = await Promise.all([import('../src/content/meta.ts'), import('../src/content/sort.ts')]);
const routes = routeMeta(pages, sortProjects(projects));

writeSeoFiles({ distDir, siteUrl, paths: routes.map((r) => r.path) });
console.log(`[postbuild] site URL ${siteUrl}: wrote robots.txt and sitemap.xml (${routes.length} URLs)`);

const written = writeRoutePages({ distDir, siteUrl, pages: routes });
console.log(`[postbuild] wrote per-route HTML: ${written.join(', ')}`);

// Fail the build if the JavaScript grew past its budget or pulled in README tooling.
const chunkModules = readChunkModules(path.join(root, '.build/chunk-modules.json'));
const size = checkBundleSize(distDir, LIMITS, { chunkModules });
if (!chunkModules) size.warnings.push('no .build/chunk-modules.json, so no chunk is treated as README data and every chunk is scanned for libraries');
for (const line of size.report) console.log(`[postbuild] ${line}`);
for (const w of size.warnings) console.warn(`[postbuild] warning: ${w}`);
if (size.errors.length) {
  console.error('[postbuild] bundle budget:');
  for (const e of size.errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log('[postbuild] ok: bundle within budget');

// Fail the build if any trace of the dev-only admin ended up in dist/.
const { checkNoAdmin } = await import('./check-no-admin.mjs');
const leaked = checkNoAdmin(distDir);
if (leaked.length) {
  console.error('[postbuild] the local admin leaked into dist/:');
  for (const p of leaked) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('[postbuild] ok: no admin code in dist/');

// Nothing that must never be published (forbidden terms, phone numbers) is in what gets deployed.
const { checkGuard, DIST_TARGETS } = await import('./content-guard.mjs');
if (!checkGuard({ root, targets: DIST_TARGETS })) process.exit(1);
