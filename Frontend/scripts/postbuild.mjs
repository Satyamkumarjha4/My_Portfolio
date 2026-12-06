// Runs after `vite build` (npm postbuild): generates the files that depend on the site URL
// (VITE_SITE_URL) so no URL is hardcoded in public/, writes the static HTML of every route
// (every case file too), and runs the guards on what was built.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadEnv } from 'vite';
import { resolveSiteUrl } from './site-url.mjs';
import { writeSeoFiles } from './seo-files.mjs';
import { writeRoutePages } from './route-pages.mjs';
import { checkBundleSize, LIMITS, readChunkModules } from './check-bundle-size.mjs';

export const CASE_FILE_MODULE = 'src/ui/features/CaseFilePage.tsx';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const distDir = path.join(root, 'dist');
const env = loadEnv('production', root, 'VITE_');
const siteUrl = resolveSiteUrl(process.env.VITE_SITE_URL ?? env.VITE_SITE_URL);
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
const pages = readJson('src/config/pages.json');

// The same modules the browser uses decide every route's title, description and structured data:
// the case files of src/content/files.ts carry their own (src/content/meta.ts).
const [{ routeMeta }, { buildFiles }, { asOf, now, statusLine }] = await Promise.all([
  import('../src/content/meta.ts'),
  import('../src/content/files.ts'),
  import('../src/config/now.ts'),
]);
const files = buildFiles({
  projects: readJson('src/content/projects.json'),
  work: readJson('src/content/work.json'),
  timeline: readJson('src/content/timeline.json'),
  achievements: readJson('src/content/achievements.json'),
  site: { asOf, now, statusLine },
});
const routes = [...routeMeta(pages, []), ...files.map((f) => f.meta)];

// Every route has its share card (scripts/og-images.mjs, run before the build, into public/og/).
const { shareImage } = await import('../src/content/meta.ts');
const noCard = routes.filter((r) => !fs.existsSync(path.join(distDir, shareImage(r.path))));
if (noCard.length) {
  console.error(`[postbuild] routes without a share card in dist/og/ (run npm run og-images): ${noCard.map((r) => r.path).join(', ')}`);
  process.exit(1);
}
console.log(`[postbuild] ok: every route has its share card (${routes.length})`);

writeSeoFiles({ distDir, siteUrl, paths: routes.filter((r) => !r.noindex).map((r) => r.path) });
console.log(`[postbuild] site URL ${siteUrl}: wrote robots.txt and sitemap.xml (${routes.length} URLs)`);

// The case files are a lazily loaded chunk; their HTML asks for it at once, next to the main bundle.
const chunkModules = readChunkModules(path.join(root, '.build/chunk-modules.json'));
const caseFileChunk = Object.entries(chunkModules ?? {}).find(([, modules]) => modules.includes(CASE_FILE_MODULE))?.[0];
if (!caseFileChunk) console.warn(`[postbuild] warning: no chunk holds ${CASE_FILE_MODULE}, so case-file pages preload nothing`);
const casePaths = new Set(files.map((f) => f.path));
const preloadFor = (page) => (caseFileChunk && casePaths.has(page.path) ? [`/${caseFileChunk}`] : []);
// The home page's largest images are the hero's photos on show (photoSources.ts), which the browser
// would otherwise find only once the JavaScript has run: its HTML asks for them at once, the same
// files the <img>s pick.
const [{ site }, { photosOnShow, photoSrcSet, PHOTO_SIZES }] = await Promise.all([
  import('../src/config/site.ts'),
  import('../src/ui/components/hero/photoSources.ts'),
]);
const photosDir = path.join(distDir, 'photos');
const present = fs.existsSync(photosDir) ? fs.readdirSync(photosDir).map((f) => `/photos/${f}`) : [];
const heroImages = photosOnShow(site.photos, present).map((p) => ({ href: p.src, srcset: photoSrcSet(p, present), sizes: PHOTO_SIZES }));
const imagesFor = (page) => (page.path === '/' ? heroImages : []);
const written = writeRoutePages({ distDir, siteUrl, pages: routes, preloadFor, imagesFor });
console.log(`[postbuild] wrote per-route HTML: ${written.length} pages (${files.length} case files)`);

// Fail the build if a page has an inline script the CSP would block (the theme script, see scripts/csp.mjs).
const { cspOf, missingScriptHashes } = await import('./csp.mjs');
const csp = cspOf(readJson('vercel.json'));
const htmlFiles = fs.readdirSync(distDir, { recursive: true }).filter((f) => String(f).endsWith('.html'));
const blocked = htmlFiles.flatMap((f) => missingScriptHashes(fs.readFileSync(path.join(distDir, String(f)), 'utf8'), csp).map((h) => `${f}: ${h}`));
if (blocked.length) {
  console.error('[postbuild] inline scripts the CSP in vercel.json would block (add their hash to script-src):');
  for (const b of blocked) console.error(`  - ${b}`);
  process.exit(1);
}
console.log(`[postbuild] ok: every inline script of ${htmlFiles.length} pages is allowed by the CSP`);

// Fail the build if the JavaScript grew past its budget or pulled in README tooling.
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
