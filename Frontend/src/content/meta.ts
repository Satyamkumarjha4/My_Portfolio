// Per-route <head> values (title, description, share image), shared by the browser
// (usePageMeta) and the build (scripts/postbuild.mjs -> route-pages.mjs), so the static HTML
// and the in-app tags can never drift apart. Node loads this file directly via type
// stripping: keep it to erasable TypeScript and use ".ts" on relative imports.
import { summaryOf, truncateAtWord } from './derive.ts';
import type { Project } from './schema.ts';
import { site } from '../config/site.ts';

const SITE_NAME = 'Satyam Kumar Jha';
export const TITLE_MAX = 60;

// Every route has a share card of its own, 1200x630, made when the site is built
// (scripts/og-images.mjs writes them to public/og/, mirroring the route's path).
export const OG_IMAGE_SIZE = { width: 1200, height: 630 };
export const shareImage = (path: string): string => (path === '/' ? '/og/home.png' : `/og${path.replace(/\/$/, '')}.png`);

export interface PageConfig {
  path: string;
  title: string;
  description: string;
}

export interface RouteMeta extends PageConfig {
  // The share card's text alternative. Absent = the title. (The card itself: shareImage(path).)
  imageAlt?: string;
  // Only on project routes: the project's own name (the title adds the site name) and the
  // address of its code, for the structured data (see routeJsonLd).
  name?: string;
  codeRepository?: string;
  // Kept out of search results and the sitemap.
  noindex?: boolean;
}

// "<title> | Satyam Kumar Jha". A long project title is cut at a word (with an ellipsis) so the
// part before the site name stays within TITLE_MAX characters.
export const projectTitle = (title: string): string => `${truncateAtWord(title, TITLE_MAX)} | ${SITE_NAME}`;

// Where a project's page is (routes.ts, which the dev server's config loads without the site's words).
export { projectPath } from './routes.ts';
import { projectPath } from './routes.ts';

// Shown by projects that have no screenshot yet.
export const PLACEHOLDER_IMAGE = '/project_images/placeholder.svg';

export const projectMeta = (project: Pick<Project, 'slug' | 'title' | 'summary' | 'description' | 'githubUrl'>): RouteMeta => ({
  path: projectPath(project.slug),
  title: projectTitle(project.title),
  description: summaryOf(project),
  name: project.title,
  codeRepository: project.githubUrl,
});

export const notFoundMeta: RouteMeta = {
  path: '/',
  title: `Page not found | ${SITE_NAME}`,
  description: "That page doesn't exist.",
  noindex: true,
};

// The static pages from src/config/pages.json plus one route per project.
export const routeMeta = (pages: readonly PageConfig[], projects: readonly Project[]): RouteMeta[] => [
  ...pages,
  ...projects.map(projectMeta),
];

export const findRouteMeta = (path: string, pages: readonly PageConfig[], projects: readonly Project[]): RouteMeta | undefined =>
  routeMeta(pages, projects).find((r) => r.path === path);

// A /path becomes siteUrl + path; absolute URLs are left alone.
export const absoluteUrl = (siteUrl: string, ref: string): string => (ref.startsWith('/') ? `${siteUrl}${ref}` : ref);

// Structured data (schema.org): the Person on the home page; for a project page, a piece of
// software with its code repository or, for a project whose code is not public, a creative work,
// with its author. null for every other route.
export const ROUTE_JSON_LD_ID = 'route-jsonld';

// Who the site is about: the home page's structured data (site.ts).
export const personJsonLd = (siteUrl: string): Record<string, unknown> => ({
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: site.name,
  url: `${siteUrl}/`,
  image: absoluteUrl(siteUrl, shareImage('/')),
  jobTitle: site.shortTitle,
  description: site.roleLine,
  sameAs: [site.github.url, site.linkedin.url],
  alumniOf: { '@type': 'CollegeOrUniversity', name: site.alumniOf.name, alternateName: site.alumniOf.alternateName },
});

export const routeJsonLd = (meta: RouteMeta, siteUrl: string): Record<string, unknown> | null => {
  if (meta.path === '/' && !meta.noindex) return personJsonLd(siteUrl);
  if (!meta.name) return null;
  return {
    '@context': 'https://schema.org',
    '@type': meta.codeRepository ? 'SoftwareSourceCode' : 'CreativeWork',
    name: meta.name,
    description: meta.description,
    ...(meta.codeRepository ? { codeRepository: meta.codeRepository } : {}),
    url: `${siteUrl}${meta.path}`,
    author: { '@type': 'Person', name: SITE_NAME, url: `${siteUrl}/` },
  };
};

// JSON for the inside of a <script> tag. "<" is escaped so that text from the content (a title
// containing "</script>") can never end the tag, and the two line separators that are not
// valid in JavaScript strings are escaped too.
export const serializeJsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
