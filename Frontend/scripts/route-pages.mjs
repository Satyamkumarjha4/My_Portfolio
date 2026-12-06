import fs from 'node:fs';
import path from 'node:path';
import { absoluteUrl, notFoundMeta, ROUTE_JSON_LD_ID, routeJsonLd, serializeJsonLd, shareImage } from '../src/content/meta.ts';

const escapeHtml = (value) =>
  String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Replace exactly one tag; fail loudly if index.html drifts from what we expect,
// so a route can never silently ship with the home page's tags.
const replaceOne = (html, pattern, replacement, label) => {
  if (!pattern.test(html)) throw new Error(`[route-pages] could not find ${label} in index.html`);
  return html.replace(pattern, () => replacement);
};

export const canonicalFor = (siteUrl, pagePath) => `${siteUrl}${pagePath}`;

// `page` is a RouteMeta (src/content/meta.ts): path, title, description, and the share card's
// text (imageAlt; the card is shareImage(path)). `noindex` adds a robots meta tag.
// `preload` lists /assets/... JavaScript files the route needs at once (a lazily loaded page).
// `images` lists images to fetch first ({ href, srcset, sizes }: the same as the <img> that shows
// it, so the browser picks the same file), such as the home page's first photo.
export const renderRoutePage = (template, { siteUrl, page, noindex = false, preload = [], images = [] }) => {
  const url = canonicalFor(siteUrl, page.path);
  const title = escapeHtml(page.title);
  const description = escapeHtml(page.description);
  const image = escapeHtml(absoluteUrl(siteUrl, shareImage(page.path)));
  const alt = escapeHtml(page.imageAlt ?? page.title);

  let html = template;
  html = replaceOne(html, /<title>[^<]*<\/title>/, `<title>${title}</title>`, '<title>');
  html = replaceOne(html, /<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`, 'meta description');
  html = replaceOne(html, /<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${url}" />`, 'canonical');
  html = replaceOne(html, /<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`, 'og:title');
  html = replaceOne(html, /<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`, 'og:description');
  html = replaceOne(html, /<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${url}" />`, 'og:url');
  html = replaceOne(html, /<meta property="og:image" content="[^"]*" \/>/, `<meta property="og:image" content="${image}" />`, 'og:image');
  html = replaceOne(html, /<meta name="twitter:card" content="[^"]*" \/>/, '<meta name="twitter:card" content="summary_large_image" />', 'twitter:card');
  html = replaceOne(html, /<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`, 'twitter:title');
  html = replaceOne(html, /<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${description}" />`, 'twitter:description');
  html = replaceOne(html, /<meta name="twitter:image" content="[^"]*" \/>/, `<meta name="twitter:image" content="${image}" />`, 'twitter:image');
  html = replaceOne(html, /<meta property="og:image:alt" content="[^"]*" \/>/, `<meta property="og:image:alt" content="${alt}" />`, 'og:image:alt');
  // Structured data: the Person on the home page, a project page as software (meta.ts routeJsonLd).
  const jsonLd = routeJsonLd(page, siteUrl);
  if (jsonLd) {
    html = replaceOne(html, /<\/head>/, `  <script type="application/ld+json" id="${ROUTE_JSON_LD_ID}">${serializeJsonLd(jsonLd)}</script>\n  </head>`, '</head>');
  }
  if (noindex) html = replaceOne(html, /<\/head>/, '  <meta name="robots" content="noindex" />\n  </head>', '</head>');
  for (const { href, srcset, sizes } of images) {
    const responsive = srcset ? ` imagesrcset="${escapeHtml(srcset)}" imagesizes="${escapeHtml(sizes ?? '100vw')}"` : '';
    html = replaceOne(html, /<\/head>/, `  <link rel="preload" as="image" href="${escapeHtml(href)}"${responsive} fetchpriority="high" />\n  </head>`, '</head>');
  }
  for (const href of preload) {
    html = replaceOne(html, /<\/head>/, `  <link rel="modulepreload" crossorigin href="${escapeHtml(href)}" />\n  </head>`, '</head>');
  }
  return html;
};

// "/" overwrites dist/index.html; every other route gets dist/<route>/index.html.
export const outputFileFor = (distDir, pagePath) =>
  pagePath === '/' ? path.join(distDir, 'index.html') : path.join(distDir, pagePath.replace(/^\//, ''), 'index.html');

// dist/404.html: the app shell with a "not found" head and noindex. Vercel serves it, with a 404
// status, for any path that matches no file and no rewrite (e.g. /projects/unknown); the app then
// shows its own NotFound page.
export const NOT_FOUND_FILE = '404.html';

// `preloadFor(page)` and `imagesFor(page)` give the files to preload on a route (see renderRoutePage).
export const writeRoutePages = ({ distDir, siteUrl, pages, notFound = true, preloadFor = () => [], imagesFor = () => [] }) => {
  const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
  const written = [];
  const seen = new Set();
  for (const page of pages) {
    const file = outputFileFor(distDir, page.path);
    if (seen.has(file)) throw new Error(`[route-pages] two routes write ${path.relative(distDir, file)} (path ${page.path})`);
    seen.add(file);
    const html = renderRoutePage(template, { siteUrl, page, noindex: page.noindex === true, preload: preloadFor(page), images: imagesFor(page) });
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    written.push(path.relative(distDir, file));
  }
  if (notFound) {
    fs.writeFileSync(path.join(distDir, NOT_FOUND_FILE), renderRoutePage(template, { siteUrl, page: notFoundMeta, noindex: true }));
    written.push(NOT_FOUND_FILE);
  }
  return written;
};
