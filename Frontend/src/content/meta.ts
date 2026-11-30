// Per-route <head> values (title, description, share image), shared by the browser
// (usePageMeta) and the build (scripts/postbuild.mjs -> route-pages.mjs), so the static HTML
// and the in-app tags can never drift apart. Node loads this file directly via type
// stripping: keep it to erasable TypeScript and use ".ts" on relative imports.
import { summaryOf, truncateAtWord } from './derive.ts';
import type { Project } from './schema.ts';

export const SITE_NAME = 'Satyam Kumar Jha';
export const TITLE_MAX = 60;

// The share card used wherever a route has no image of its own (1200x630, in public/).
export const DEFAULT_OG_IMAGE = '/og-image.png';
export const DEFAULT_OG_IMAGE_ALT = 'Satyam Kumar Jha - Full-Stack and AI/ML Developer';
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
}

// "<title> | Satyam Kumar Jha". A long project title is cut at a word (with an ellipsis) so the
// part before the site name stays within TITLE_MAX characters.
export const projectTitle = (title: string): string => `${truncateAtWord(title, TITLE_MAX)} | ${SITE_NAME}`;

export const projectPath = (slug: string): string => `/projects/${slug}`;

export const projectMeta = (project: Pick<Project, 'slug' | 'title' | 'summary' | 'description' | 'imageUrl' | 'imageAlt'>): RouteMeta => ({
  path: projectPath(project.slug),
  title: projectTitle(project.title),
  description: summaryOf(project),
  image: project.imageUrl,
  imageAlt: project.imageAlt?.trim() || project.title,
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
