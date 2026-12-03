// Where a project's README comes from. Pure: the build script (scripts/readmes.mjs) and the
// tests use it, the browser does not. Node loads this file directly via type stripping, so keep
// it to erasable TypeScript and use ".ts" on relative imports.
import type { Project } from '../schema.ts';

export interface ReadmeSource {
  owner: string;
  repo: string;
  // A branch or tag; absent = the repository's default branch.
  ref?: string;
  // A folder inside the repository whose README is wanted; absent = the repository root.
  path?: string;
}

export type SourceResult = { kind: 'source'; source: ReadmeSource } | { kind: 'skipped'; reason: SkipReason };

// Why no README is fetched:
//  disabled      the project says `readme: false`
//  profile       githubUrl is a user or organisation page, not a repository
//  file          githubUrl points at one file (a blob), which says nothing about the project
//  not-github    githubUrl is not on github.com
//  not-markdown  the repository's README is .rst, .txt or has no extension
export type SkipReason = 'disabled' | 'profile' | 'file' | 'not-github' | 'not-markdown';

const REPO = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;

const clean = (value: string | undefined): string | undefined => {
  const v = value?.trim().replace(/^\/+|\/+$/g, '');
  return v ? v : undefined;
};

export const resolveReadmeSource = (project: Pick<Project, 'githubUrl' | 'readme'>): SourceResult => {
  const { readme } = project;
  if (readme === false) return { kind: 'skipped', reason: 'disabled' };

  // An explicit source wins over whatever githubUrl says.
  if (readme) {
    const [owner, repo] = readme.repo.split('/');
    if (!REPO.test(readme.repo)) return { kind: 'skipped', reason: 'not-github' };
    return { kind: 'source', source: { owner, repo, ref: clean(readme.ref), path: clean(readme.path) } };
  }

  if (!project.githubUrl) return { kind: 'skipped', reason: 'not-github' };
  let url: URL;
  try {
    url = new URL(project.githubUrl);
  } catch {
    return { kind: 'skipped', reason: 'not-github' };
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return { kind: 'skipped', reason: 'not-github' };
  if (!/^(www\.)?github\.com$/i.test(url.hostname)) return { kind: 'skipped', reason: 'not-github' };

  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) return { kind: 'skipped', reason: 'profile' };
  const owner = parts[0];
  const repo = parts[1].replace(/\.git$/, '');
  if (!REPO.test(`${owner}/${repo}`)) return { kind: 'skipped', reason: 'not-github' };

  const [, , kind, ref, ...dir] = parts;
  if (kind === 'blob') return { kind: 'skipped', reason: 'file' };
  // .../tree/<ref>/<folder>: the README of that folder. (A branch name that contains a slash
  // would be read as ref + folder; use an explicit `readme` source for those.)
  if (kind === 'tree' && ref) return { kind: 'source', source: { owner, repo, ref, path: clean(dir.join('/')) } };
  return { kind: 'source', source: { owner, repo } };
};

// The GitHub page of a README source, for "View on GitHub".
export const sourceHtmlUrl = (s: ReadmeSource): string => {
  const base = `https://github.com/${s.owner}/${s.repo}`;
  if (!s.path && !s.ref) return base;
  return `${base}/tree/${s.ref ?? 'HEAD'}${s.path ? `/${s.path}` : ''}`;
};
