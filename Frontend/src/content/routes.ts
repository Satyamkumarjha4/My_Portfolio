// Where each entry of the line opens (decided in v3 stage 2; the case files of stage 3 fill them):
//   projects                        -> /projects/:slug
//   companies                       -> /work/:company
//   a company's case files          -> /work/:company/:file
//   everything else (education, hackathons, certificates, milestones, the next station, Now)
//                                   -> /file/:slug
// src/content/files.ts builds the page of each path.
//
// Shared by the browser and the build, so keep it to erasable TypeScript and use ".ts" on
// relative imports.
import { projectPath } from './meta.ts';

export const workPath = (company: string): string => `/work/${company}`;
export const caseFilePath = (company: string, file: string): string => `/work/${company}/${file}`;
export const filePath = (slug: string): string => `/file/${slug}`;

// The "Now" stop of the line (src/content/line.ts) opens /file/now.
export const NOW_REF = 'now';

type EntrySource = 'project' | 'work' | 'timeline' | 'achievement' | 'now';

// The path an entry of the line opens: `source` and `ref` of a line card (src/content/line.ts).
export const entryPath = ({ source, ref }: { source: EntrySource; ref: string }): string =>
  source === 'project' ? projectPath(ref) : source === 'work' ? workPath(ref) : filePath(ref);

// The id of an entry's row on the line, so a case file can send the reader back to it (/#line-project-socra).
export const lineRowId = ({ source, ref }: { source: EntrySource; ref: string }): string => `line-${source}-${ref}`;
