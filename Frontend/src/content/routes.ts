// Where each entry of the line opens (decided in v3 stage 2; the case files of stage 3 fill them):
//   projects                        -> /projects/:slug
//   companies                       -> /work/:company
//   a company's case files          -> /work/:company/:file
//   everything else (education, hackathons, certificates, milestones, the next station, Now)
//                                   -> /file/:slug
// src/content/files.ts builds the page of each path.
//
// Shared by the browser and the build, so keep it to erasable TypeScript and use ".ts" on
// relative imports. It imports nothing: the dev server's config loads it (through line.ts), and a file
// it loads restarts the server when it changes.

export const projectPath = (slug: string): string => `/projects/${slug}`;
export const workPath = (company: string): string => `/work/${company}`;
export const caseFilePath = (company: string, file: string): string => `/work/${company}/${file}`;
export const filePath = (slug: string): string => `/file/${slug}`;

// The "Now" stop of the line (src/content/line.ts) opens /file/now.
export const NOW_REF = 'now';

type EntrySource = 'project' | 'work' | 'timeline' | 'achievement' | 'now';

// The path an entry of the line opens: `source` and `ref` of a line card (src/content/line.ts).
export const entryPath = ({ source, ref }: { source: EntrySource; ref: string }): string =>
  source === 'project' ? projectPath(ref) : source === 'work' ? workPath(ref) : filePath(ref);

// The id of an entry's row on the line ("My journey"), so a case file can send the reader back to it
// (/#journey-project-socra).
export const lineRowId = ({ source, ref }: { source: EntrySource; ref: string }): string => `journey-${source}-${ref}`;

// Anchors from before the section was renamed: #line is now #journey, #line-project-socra is
// #journey-project-socra. Links shared with the old names still land in the right place.
export const currentAnchor = (id: string): string => (id === 'line' || id.startsWith('line-') ? `journey${id.slice(4)}` : id);
