import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderRoutePage, outputFileFor, writeRoutePages } from './route-pages.mjs';
import { notFoundMeta, projectMeta, routeMeta, routeJsonLd } from '../src/content/meta.ts';
import { buildFiles } from '../src/content/files.ts';
import { asOf, now, statusLine } from '../src/config/now.ts';

const root = path.resolve(import.meta.dirname, '..');
const template = fs.readFileSync(path.join(root, 'index.html'), 'utf8').replaceAll('__SITE_URL__', 'https://example.dev');
const pages = JSON.parse(fs.readFileSync(path.join(root, 'src/config/pages.json'), 'utf8'));
// pages.json only lists "/" now; the renderer is generic, so these stand in for any other page.
const extra = [
  { path: '/about', title: 'About | Satyam Kumar Jha', description: 'About page.' },
  { path: '/projects', title: 'Projects | Satyam Kumar Jha', description: 'Projects page.' },
  { path: '/info', title: 'Info | Satyam Kumar Jha', description: 'Info page.' },
];
const siteUrl = 'https://example.dev';
const projects = JSON.parse(fs.readFileSync(path.join(root, 'src/content/projects.json'), 'utf8'));
const readContent = (name) => JSON.parse(fs.readFileSync(path.join(root, `src/content/${name}.json`), 'utf8'));
const files = buildFiles({
  projects,
  work: readContent('work'),
  timeline: readContent('timeline'),
  achievements: readContent('achievements'),
  site: { asOf, now, statusLine },
});
const project = projectMeta(projects.find((p) => p.slug === 'movie'));

const meta = (html, re) => re.exec(html)?.[1];

describe('renderRoutePage', () => {
  it('sets title, description, canonical, og and twitter tags for a route', () => {
    const page = extra[1];
    const html = renderRoutePage(template, { siteUrl, page });
    expect(html).toContain('<title>Projects | Satyam Kumar Jha</title>');
    expect(meta(html, /<meta name="description" content="([^"]*)"/)).toBe(page.description);
    expect(meta(html, /<link rel="canonical" href="([^"]*)"/)).toBe('https://example.dev/projects');
    expect(meta(html, /property="og:url" content="([^"]*)"/)).toBe('https://example.dev/projects');
    expect(meta(html, /property="og:title" content="([^"]*)"/)).toBe('Projects | Satyam Kumar Jha');
    expect(meta(html, /property="og:description" content="([^"]*)"/)).toBe(page.description);
    expect(meta(html, /property="og:image" content="([^"]*)"/)).toBe('https://example.dev/og/projects.png');
    expect(meta(html, /name="twitter:card" content="([^"]*)"/)).toBe('summary_large_image');
    expect(meta(html, /name="twitter:title" content="([^"]*)"/)).toBe('Projects | Satyam Kumar Jha');
    expect(meta(html, /name="twitter:image" content="([^"]*)"/)).toBe('https://example.dev/og/projects.png');
  });

  it('uses a trailing-slash canonical only for the home page, and escapes HTML', () => {
    const home = renderRoutePage(template, { siteUrl, page: pages[0] });
    expect(meta(home, /<link rel="canonical" href="([^"]*)"/)).toBe('https://example.dev/');
    expect(home).toContain('GenAI, multi-agent systems &amp; automation</title>');
    const tricky = renderRoutePage(template, { siteUrl, page: { path: '/x', title: 'A "q" <b>', description: 'a & b' } });
    expect(tricky).toContain('<title>A &quot;q&quot; &lt;b&gt;</title>');
    expect(tricky).toContain('content="a &amp; b"');
  });

  it('keeps everything else in the document untouched', () => {
    const html = renderRoutePage(template, { siteUrl, page: extra[0] });
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('<script type="module"');
  });

  it('throws when the template no longer has an expected tag', () => {
    const broken = template.replace(/<link rel="canonical"[^>]*>/, '');
    expect(() => renderRoutePage(broken, { siteUrl, page: extra[0] })).toThrow(/canonical/);
  });
});

describe('writeRoutePages', () => {
  it('writes dist/<route>/index.html for every page and rewrites dist/index.html for "/"', () => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
    fs.writeFileSync(path.join(dist, 'index.html'), template);
    const written = writeRoutePages({ distDir: dist, siteUrl, pages: [...pages, ...extra] });
    expect(written.sort()).toEqual(['404.html', 'about/index.html', 'index.html', 'info/index.html', 'projects/index.html']);
    expect(fs.readFileSync(path.join(dist, 'about/index.html'), 'utf8')).toContain('<title>About | Satyam Kumar Jha</title>');
    expect(outputFileFor('/d', '/')).toBe('/d/index.html');
    fs.rmSync(dist, { recursive: true });
  });
});

describe('project routes', () => {
  it('writes the project\'s own title, description, canonical and share card', () => {
    const html = renderRoutePage(template, { siteUrl, page: project });
    expect(html).toContain('<title>Movie Buddy | Satyam Kumar Jha</title>');
    expect(meta(html, /<meta name="description" content="([^"]*)"/)).toBe(project.description);
    expect(meta(html, /<link rel="canonical" href="([^"]*)"/)).toBe('https://example.dev/projects/movie');
    expect(meta(html, /property="og:url" content="([^"]*)"/)).toBe('https://example.dev/projects/movie');
    expect(meta(html, /property="og:image" content="([^"]*)"/)).toBe('https://example.dev/og/projects/movie.png');
    expect(meta(html, /name="twitter:image" content="([^"]*)"/)).toBe('https://example.dev/og/projects/movie.png');
    expect(meta(html, /property="og:image:alt" content="([^"]*)"/)).toBe('Movie Buddy | Satyam Kumar Jha');
  });

  it('keeps the 1200x630 size tags: every card is that size', () => {
    for (const page of [project, extra[0], pages[0]]) {
      const html = renderRoutePage(template, { siteUrl, page });
      expect(meta(html, /property="og:image:width" content="([^"]*)"/)).toBe('1200');
      expect(meta(html, /property="og:image:height" content="([^"]*)"/)).toBe('630');
    }
  });

  it('uses the alt text given, escaped', () => {
    const html = renderRoutePage(template, { siteUrl, page: { ...project, imageAlt: 'A "quoted" alt' } });
    expect(meta(html, /property="og:image:alt" content="([^"]*)"/)).toBe('A &quot;quoted&quot; alt');
  });

  it('adds noindex only when asked', () => {
    expect(renderRoutePage(template, { siteUrl, page: project })).not.toContain('noindex');
    const html = renderRoutePage(template, { siteUrl, page: notFoundMeta, noindex: true });
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain('<title>Page not found | Satyam Kumar Jha</title>');
    expect(html.match(/<\/head>/g)).toHaveLength(1);
  });
});

describe('writeRoutePages with projects', () => {
  const setup = () => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
    fs.writeFileSync(path.join(dist, 'index.html'), template);
    return dist;
  };

  it('writes dist/projects/<slug>/index.html for every project, and dist/404.html with noindex', () => {
    const dist = setup();
    const written = writeRoutePages({ distDir: dist, siteUrl, pages: routeMeta(pages, projects) });
    for (const p of projects) {
      expect(written).toContain(`projects/${p.slug}/index.html`);
      const html = fs.readFileSync(path.join(dist, 'projects', p.slug, 'index.html'), 'utf8');
      expect(html).toContain(`<title>${p.title.replace(/&/g, '&amp;')} | Satyam Kumar Jha</title>`);
      expect(html).toContain(`href="https://example.dev/projects/${p.slug}"`);
      expect(html).not.toContain('noindex');
    }
    const notFound = fs.readFileSync(path.join(dist, '404.html'), 'utf8');
    expect(notFound).toContain('noindex');
    expect(notFound).toContain('<div id="root"></div>');
    expect(written).toContain('404.html');
    // the home page must not be the rewritten template of another route
    expect(fs.readFileSync(path.join(dist, 'index.html'), 'utf8')).toContain('GenAI, multi-agent systems &amp; automation</title>');
    fs.rmSync(dist, { recursive: true });
  });

  it('writes a real, indexable page for every case file, with its own title, description and canonical', () => {
    const dist = setup();
    const written = writeRoutePages({ distDir: dist, siteUrl, pages: [...routeMeta(pages, []), ...files.map((f) => f.meta)] });
    for (const f of files) {
      const rel = `${f.path.slice(1)}/index.html`;
      expect(written).toContain(rel);
      const html = fs.readFileSync(path.join(dist, rel), 'utf8');
      expect(html, rel).not.toContain('noindex');
      expect(html, rel).toContain(`<link rel="canonical" href="https://example.dev${f.path}" />`);
      expect(meta(html, /<title>([^<]*)<\/title>/), rel).toBe(f.meta.title.replace(/&/g, '&amp;'));
      expect(meta(html, /<meta name="description" content="([^"]*)"/)?.length, rel).toBeGreaterThan(20);
    }
    const read = (rel) => fs.readFileSync(path.join(dist, rel), 'utf8');
    expect(read('work/astro/gateway/index.html')).toContain('<title>API gateway | Satyam Kumar Jha</title>');
    expect(read('file/cbs8/index.html')).toContain('<title>hackCBS 8.0 | Satyam Kumar Jha</title>');
    fs.rmSync(dist, { recursive: true });
  });

  it('preloads the files preloadFor gives a route, inside <head>, and nothing on the others', () => {
    const dist = setup();
    const preloadFor = (page) => (page.path.startsWith('/projects/') ? ['/assets/CaseFilePage-abc.js'] : []);
    writeRoutePages({ distDir: dist, siteUrl, pages: routeMeta(pages, projects), preloadFor });
    const read = (rel) => fs.readFileSync(path.join(dist, rel), 'utf8');
    const project = read(`projects/${projects[0].slug}/index.html`);
    const tag = '<link rel="modulepreload" crossorigin href="/assets/CaseFilePage-abc.js" />';
    expect(project.split(tag)).toHaveLength(2);
    expect(project.indexOf(tag)).toBeLessThan(project.indexOf('</head>'));
    for (const rel of ['index.html', '404.html']) expect(read(rel)).not.toContain('modulepreload');
    fs.rmSync(dist, { recursive: true });
  });

  it('preloads the images imagesFor gives a route, first and with the <img>\'s srcset and sizes, and none on the others', () => {
    const dist = setup();
    const imagesFor = (page) =>
      page.path === '/' ? [{ href: '/photos/a.webp', srcset: '/photos/a-600.webp 600w, /photos/a.webp 1200w', sizes: '(min-width: 640px) 300px, 260px' }] : [];
    writeRoutePages({ distDir: dist, siteUrl, pages: routeMeta(pages, projects), imagesFor });
    const read = (rel) => fs.readFileSync(path.join(dist, rel), 'utf8');
    const home = read('index.html');
    const tag =
      '<link rel="preload" as="image" href="/photos/a.webp" imagesrcset="/photos/a-600.webp 600w, /photos/a.webp 1200w" imagesizes="(min-width: 640px) 300px, 260px" fetchpriority="high" />';
    expect(home.split(tag)).toHaveLength(2);
    expect(home.indexOf(tag)).toBeLessThan(home.indexOf('</head>'));
    for (const rel of [`projects/${projects[0].slug}/index.html`, '404.html']) expect(read(rel)).not.toContain('as="image"');
    fs.rmSync(dist, { recursive: true });
  });

  it('does not write a 404.html when told not to', () => {
    const dist = setup();
    writeRoutePages({ distDir: dist, siteUrl, pages: [pages[0]], notFound: false });
    expect(fs.existsSync(path.join(dist, '404.html'))).toBe(false);
    fs.rmSync(dist, { recursive: true });
  });

  it('refuses two routes that would write the same file', () => {
    const dist = setup();
    expect(() => writeRoutePages({ distDir: dist, siteUrl, pages: [extra[0], { ...extra[0], title: 'Again' }] })).toThrow(/two routes write about\/index\.html/);
    fs.rmSync(dist, { recursive: true });
  });
});

describe('structured data (JSON-LD) in the static HTML', () => {
  const ldTags = (html) => [...html.matchAll(/<script type="application\/ld\+json"([^>]*)>([\s\S]*?)<\/script>/g)].map((m) => ({ attrs: m[1], body: m[2] }));

  it('a project page has its own SoftwareSourceCode as one valid JSON-LD block', () => {
    const html = renderRoutePage(template, { siteUrl, page: project });
    const tags = ldTags(html);
    expect(tags).toHaveLength(1);
    const [own] = tags.map((t) => JSON.parse(t.body));
    expect(own).toEqual(routeJsonLd(project, siteUrl));
    expect(own).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'SoftwareSourceCode',
      name: 'Movie Buddy',
      codeRepository: 'https://github.com/Satyamkumarjha4/Movie_Recomendation_System',
      url: 'https://example.dev/projects/movie',
      author: { '@type': 'Person', name: 'Satyam Kumar Jha', url: 'https://example.dev/' },
    });
    expect(own.description).toBe(project.description);
    expect(tags[0].attrs).toContain('id="route-jsonld"');
  });

  it('is inside <head>, and the document still has exactly one </head>', () => {
    const html = renderRoutePage(template, { siteUrl, page: project });
    expect(html.indexOf('id="route-jsonld"')).toBeLessThan(html.indexOf('</head>'));
    expect(html.match(/<\/head>/g)).toHaveLength(1);
  });

  it('the home page has the Person (job title, profiles, college), the 404 page none', () => {
    const home = ldTags(renderRoutePage(template, { siteUrl, page: pages[0] }));
    expect(home).toHaveLength(1);
    expect(JSON.parse(home[0].body)).toMatchObject({ '@type': 'Person', jobTitle: 'Software Developer', alumniOf: { alternateName: 'MAIT' } });
    expect(ldTags(renderRoutePage(template, { siteUrl, page: notFoundMeta, noindex: true }))).toHaveLength(0);
  });

  it('text from the content cannot break out of the script tag', () => {
    const hostile = { ...project, name: '</script><script>alert(1)</script>', description: '<!-- </script> -->' };
    const html = renderRoutePage(template, { siteUrl, page: hostile });
    const own = html.slice(html.indexOf('id="route-jsonld"'));
    expect(own.slice(0, own.indexOf('</head>'))).not.toMatch(/<script>alert/);
    const tags = ldTags(html);
    expect(tags).toHaveLength(1);
    expect(JSON.parse(tags[0].body).name).toBe('</script><script>alert(1)</script>');
  });

  it('every written project page has valid JSON-LD for that project', () => {
    const dist = fs.mkdtempSync(path.join(os.tmpdir(), 'dist-'));
    fs.writeFileSync(path.join(dist, 'index.html'), template);
    writeRoutePages({ distDir: dist, siteUrl, pages: routeMeta(pages, projects) });
    for (const p of projects) {
      const tags = ldTags(fs.readFileSync(path.join(dist, 'projects', p.slug, 'index.html'), 'utf8'));
      expect(tags, p.slug).toHaveLength(1);
      const own = JSON.parse(tags[0].body);
      // software with its code when the repository is public, otherwise a creative work
      expect(own['@type']).toBe(p.githubUrl ? 'SoftwareSourceCode' : 'CreativeWork');
      expect(own.name).toBe(p.title);
      expect(own.url).toBe(`https://example.dev/projects/${p.slug}`);
      expect(own.codeRepository).toBe(p.githubUrl);
      expect(own.author).toMatchObject({ '@type': 'Person', name: 'Satyam Kumar Jha' });
    }
    expect(ldTags(fs.readFileSync(path.join(dist, 'index.html'), 'utf8'))).toHaveLength(1);
    fs.rmSync(dist, { recursive: true });
  });
});
