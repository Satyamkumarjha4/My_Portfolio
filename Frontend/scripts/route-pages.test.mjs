import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { renderRoutePage, outputFileFor, writeRoutePages } from './route-pages.mjs';
import { notFoundMeta, projectMeta, routeMeta } from '../src/content/meta.ts';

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
const project = projectMeta(projects.find((p) => p.slug === 'movie-buddy'));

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
    expect(meta(html, /property="og:image" content="([^"]*)"/)).toBe('https://example.dev/og-image.png');
    expect(meta(html, /name="twitter:card" content="([^"]*)"/)).toBe('summary_large_image');
    expect(meta(html, /name="twitter:title" content="([^"]*)"/)).toBe('Projects | Satyam Kumar Jha');
    expect(meta(html, /name="twitter:image" content="([^"]*)"/)).toBe('https://example.dev/og-image.png');
  });

  it('uses a trailing-slash canonical only for the home page, and escapes HTML', () => {
    const home = renderRoutePage(template, { siteUrl, page: pages[0] });
    expect(meta(home, /<link rel="canonical" href="([^"]*)"/)).toBe('https://example.dev/');
    expect(home).toContain('Full-Stack &amp; AI/ML Developer</title>');
    const tricky = renderRoutePage(template, { siteUrl, page: { path: '/x', title: 'A "q" <b>', description: 'a & b' } });
    expect(tricky).toContain('<title>A &quot;q&quot; &lt;b&gt;</title>');
    expect(tricky).toContain('content="a &amp; b"');
  });

  it('keeps everything else in the document untouched', () => {
    const html = renderRoutePage(template, { siteUrl, page: extra[0] });
    expect(html).toContain('<div id="root"></div>');
    expect(html).toContain('application/ld+json');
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
  it('writes the project\'s own title, description, canonical and share image', () => {
    const html = renderRoutePage(template, { siteUrl, page: project });
    expect(html).toContain('<title>Movie Buddy – Recommendation Engine | Satyam Kumar Jha</title>');
    expect(meta(html, /<meta name="description" content="([^"]*)"/)).toBe(project.description);
    expect(meta(html, /<link rel="canonical" href="([^"]*)"/)).toBe('https://example.dev/projects/movie-buddy');
    expect(meta(html, /property="og:url" content="([^"]*)"/)).toBe('https://example.dev/projects/movie-buddy');
    expect(meta(html, /property="og:image" content="([^"]*)"/)).toBe('https://example.dev/project_images/movie_recomendation_system.png');
    expect(meta(html, /name="twitter:image" content="([^"]*)"/)).toBe('https://example.dev/project_images/movie_recomendation_system.png');
    expect(meta(html, /property="og:image:alt" content="([^"]*)"/)).toBe('Movie Buddy – Recommendation Engine');
  });

  it('drops the 1200x630 size tags, which describe the default card only', () => {
    const html = renderRoutePage(template, { siteUrl, page: project });
    expect(html).not.toContain('og:image:width');
    expect(html).not.toContain('og:image:height');
    expect(html).not.toMatch(/\n[ \t]*\n[ \t]*\n/); // no blank lines left where they were
  });

  it('keeps the size tags and the default alt text on routes without an image of their own', () => {
    const html = renderRoutePage(template, { siteUrl, page: extra[0] });
    expect(meta(html, /property="og:image:width" content="([^"]*)"/)).toBe('1200');
    expect(meta(html, /property="og:image:height" content="([^"]*)"/)).toBe('630');
    expect(meta(html, /property="og:image:alt" content="([^"]*)"/)).toContain('Full-Stack');
  });

  it('keeps an absolute image URL as it is, and uses the alt text given', () => {
    const html = renderRoutePage(template, { siteUrl, page: { ...project, image: 'https://cdn.example/x.png?a=1&b=2', imageAlt: 'A "quoted" alt' } });
    expect(meta(html, /property="og:image" content="([^"]*)"/)).toBe('https://cdn.example/x.png?a=1&amp;b=2');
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
    expect(fs.readFileSync(path.join(dist, 'index.html'), 'utf8')).toContain('Full-Stack &amp; AI/ML Developer</title>');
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
