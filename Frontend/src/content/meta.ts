// Per-route <head> values (title, description, share image), shared by the browser
// (usePageMeta) and the build (scripts/postbuild.mjs -> route-pages.mjs), so the static HTML
// and the in-app tags can never drift apart. Node loads this file directly via type
// stripping: keep it to erasable TypeScript and use ".ts" on relative imports.
import { summaryOf, truncateAtWord } from './derive.ts';
import type { Project } from './schema.ts';

const SITE_NAME = 'Satyam Kumar Jha';
export const TITLE_MAX = 60;

// The share card used wherever a route has no image of its own (1200x630, in public/).
export const DEFAULT_OG_IMAGE = '/og-image.png';
export const DEFAULT_OG_IMAGE_ALT = 'Satyam Kumar Jha - Software Developer · GenAI, multi-agent systems & automation';
export const DEFAULT_OG_IMAGE_SIZE = { width: 1200, height: 630 };

export interface PageConfig {
  path: string;
  title: string;
  description: string;
}

export interface RouteMeta extends PageConfig {
  // Share image: a /path in public/ or an absolute URL. Absent = the site's default card.
  image?: string;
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

export const projectPath = (slug: string): string => `/projects/${slug}`;

// Shown by projects that have no screenshot yet.
export const PLACEHOLDER_IMAGE = '/project_images/placeholder.svg';

// Share cards need a PNG or JPEG: social sites do not render SVG, and not all of them render
// WebP. A project with such a cover shares the site's default card instead.
const NOT_FOR_SHARING = /\.(svg|webp)(\?.*)?$/i;
export const shareImageOf = (imageUrl: string): string | undefined => (NOT_FOR_SHARING.test(imageUrl) ? undefined : imageUrl);

export const projectMeta = (project: Pick<Project, 'slug' | 'title' | 'summary' | 'description' | 'imageUrl' | 'imageAlt' | 'githubUrl'>): RouteMeta => ({
  path: projectPath(project.slug),
  title: projectTitle(project.title),
  description: summaryOf(project),
  image: shareImageOf(project.imageUrl),
  imageAlt: project.imageAlt?.trim() || project.title,
  name: project.title,
  codeRepository: project.githubUrl,
});

export const notFoundMeta: RouteMeta = {
  path: '/',
  title: `Page not found | ${SITE_NAME}`,
  description: "That page doesn't exist.",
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

// Structured data (schema.org) for a project page, with its author: a piece of software with its
// code repository, or, for a project whose code is not public, a creative work. null for routes
// that are not projects.
export const ROUTE_JSON_LD_ID = 'route-jsonld';

export const routeJsonLd = (meta: RouteMeta, siteUrl: string): Record<string, unknown> | null => {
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
