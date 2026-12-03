// Where each entry of the line opens, decided in v3 stage 2 (stage 3 builds the pages):
//   projects                        -> /projects/:slug         (the existing project pages)
//   companies                       -> /work/:company
//   a company's case files          -> /work/:company/:file
//   everything else (education, hackathons, certificates, milestones, the next station, Now)
//                                   -> /file/:slug
// Until stage 3, every /work and /file path that exists in the content opens a placeholder page.
//
// Shared by the browser and the build (scripts/postbuild.mjs writes one HTML file per path), so
// keep it to erasable TypeScript and use ".ts" on relative imports.
import { projectPath, projectTitle, type RouteMeta } from './meta.ts';
import type { Achievement, TimelineItem, Work } from './schema.ts';

export const workPath = (company: string): string => `/work/${company}`;
export const caseFilePath = (company: string, file: string): string => `/work/${company}/${file}`;
export const filePath = (slug: string): string => `/file/${slug}`;

// The "Now" stop of the line (src/content/line.ts) opens /file/now.
export const NOW_REF = 'now';

// The path an entry of the line opens: `source` and `ref` of a line card (src/content/line.ts).
export const entryPath = ({ source, ref }: { source: 'project' | 'work' | 'timeline' | 'achievement' | 'now'; ref: string }): string =>
  source === 'project' ? projectPath(ref) : source === 'work' ? workPath(ref) : filePath(ref);

export interface PlaceholderContent {
  work: readonly Work[];
  timeline: readonly TimelineItem[];
  achievements: readonly Achievement[];
}

export interface PlaceholderRoute {
  path: string;
  title: string; // the record's own name
}

// Every /work and /file path the content has, with the name of what it will show.
// A WORK entry of the timeline that work.json also has is the company, at /work/:company.
export const placeholderRoutes = ({ work, timeline, achievements }: PlaceholderContent): PlaceholderRoute[] => {
  const companies = new Set(work.map((w) => w.slug));
  return [
    ...work.flatMap((w) => [
      { path: workPath(w.slug), title: w.company },
      ...w.caseFiles.map((c) => ({ path: caseFilePath(w.slug, c.slug), title: c.title })),
    ]),
    ...timeline.filter((t) => !(t.type === 'WORK' && t.slug && companies.has(t.slug))).map((t) => ({ path: filePath(t.slug ?? t.id), title: t.title })),
    ...achievements.map((a) => ({ path: filePath(a.slug ?? a.id), title: a.title })),
    { path: filePath(NOW_REF), title: 'Now' },
  ];
};

export const PLACEHOLDER_TEXT = 'This file opens in the next update.';

// The head of a placeholder page. Not indexed and not in the sitemap: there is nothing on it yet.
export const placeholderMeta = (route: PlaceholderRoute): RouteMeta => ({
  path: route.path,
  title: projectTitle(route.title),
  description: PLACEHOLDER_TEXT,
  noindex: true,
});
