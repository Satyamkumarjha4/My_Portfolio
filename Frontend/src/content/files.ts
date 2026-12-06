// The case files (v3 stage 3): one document per page of a line entry, built from the content and
// nothing else, with the sheets each kind gets (docs/v3/CaseFile.dc.html, renderVals()):
//
//   /projects/:slug        Major     Cover, Stack, Brief, README, Evidence
//                          Learning  Cover, Stack, Evidence
//   /work/:company         Company   Cover, Files
//   /work/:company/:file   Restricted Cover, Stack, Learned
//   /file/:slug            Event (hackathons) and Record (education, certificates, milestones,
//                          Now, the next station): Cover, Brief
//
// Shared by the case-file route and the build (one HTML page per document, the sitemap), so keep
// it to erasable TypeScript and use ".ts" on relative imports.
import { formatMonth, formatPeriod, periodText, summaryOf, truncateAtWord } from './derive.ts';
import { achievementTagline, buildLine, lineSubtitle, type Card } from './line.ts';
import { projectMeta, projectTitle, type RouteMeta } from './meta.ts';
import { caseFilePath, entryPath, filePath, lineRowId, NOW_REF, workPath } from './routes.ts';
import type { Achievement, Project, TimelineItem, Work } from './schema.ts';

export type FileKind = 'major' | 'learning' | 'company' | 'restricted' | 'event' | 'record';
export type SheetId = 'cover' | 'stack' | 'brief' | 'readme' | 'evidence' | 'files' | 'learned';

export const SHEETS: Record<FileKind, readonly SheetId[]> = {
  major: ['cover', 'stack', 'brief', 'readme', 'evidence'],
  learning: ['cover', 'stack', 'evidence'],
  company: ['cover', 'files'],
  restricted: ['cover', 'stack', 'learned'],
  event: ['cover', 'brief'],
  record: ['cover', 'brief'],
};

export const SHEET_LABEL: Record<SheetId, string> = {
  cover: 'Cover', stack: 'Stack', brief: 'Brief', readme: 'README', evidence: 'Evidence', files: 'Files', learned: 'Learned',
};

export type FileStatus = Card['status'];

export const STAMP: Record<FileStatus, string> = {
  active: 'ACTIVE INVESTIGATION', solved: 'CASE SOLVED', learning: 'LEARNING FILE', restricted: 'RESTRICTED FILE', record: 'ON RECORD', future: 'UNDER CONSTRUCTION',
};

// "Next file" stays inside one group, in the order of the line.
export type FileGroup = 'major' | 'learning' | 'company' | 'case-file' | 'hackathon' | 'education' | 'certificate' | 'milestone';

export interface Field {
  k: string;
  v: string;
}
// A link, or (no url) a line shown among the links that goes nowhere, such as a data source's attribution.
export interface FileLink {
  label: string;
  url?: string;
}
export interface Shot {
  src: string;
  alt: string;
  caption?: string;
}

interface Base {
  path: string;
  kind: FileKind;
  group: FileGroup;
  code: string; // "P-10", "W-02 / A", "H-05"
  title: string;
  tagline: string;
  status: FileStatus;
  form: Field[]; // the cover's underlined fields
  tags: string[];
  // The row of the line the file belongs to (a case file: its company's), and whether the line
  // shows that row in Highlights.
  lineRow: string;
  highlight: boolean;
  meta: RouteMeta;
}

export interface ProjectFile extends Base {
  kind: 'major' | 'learning';
  slug: string;
  stack: Field[]; // technology -> used for
  architecture?: { system?: string; nodes: string[]; note?: string };
  concepts: string[];
  problem?: string;
  approach?: string;
  highlights: string[];
  learned: string[];
  numbers: string[];
  facts: Field[];
  shots: Shot[];
  video?: { youtubeId: string; title: string };
  links: FileLink[];
  repoUrl?: string;
  repoLabel: string;
  readme: boolean; // false: the README is switched off for this project
}

export interface CompanyFile extends Base {
  kind: 'company';
  files: { path: string; code: string; title: string; tagline: string; when: string }[];
}

export interface RestrictedFile extends Base {
  kind: 'restricted';
  company: { path: string; title: string };
  stack: string[];
  topics: string[];
  learned: string[];
  decisions: string[];
  flow: { nodes: string[]; note?: string };
  links: FileLink[];
}

export interface RecordFile extends Base {
  kind: 'event' | 'record';
  overview?: string;
  facts: Field[];
  links: FileLink[];
}

export type FileDoc = ProjectFile | CompanyFile | RestrictedFile | RecordFile;

export interface FilesContent {
  projects: readonly Project[];
  work: readonly Work[];
  timeline: readonly TimelineItem[];
  achievements: readonly Achievement[];
  site: { statusLine: string; asOf: string; now: { tagline: string; overview: string; facts: readonly Field[] } };
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const unique = (list: readonly string[]) => [...new Set(list)];
// A short text gets the file's name in front, so the search snippet says what it is about.
const plainMeta = (path: string, title: string, description: string): RouteMeta => ({
  path, title: projectTitle(title), description: truncateAtWord(description.length < 60 ? `${title}: ${description}` : description),
});
// A record's search snippet: its tagline, then its overview unless the tagline already says it.
const recordText = (tagline: string, overview: string | undefined): string =>
  overview && !tagline.includes(overview.trim()) ? `${tagline.replace(/\.?$/, '.')} ${overview}` : tagline;

// The links of a project: its own list, or the repository and live app it names.
const projectLinks = (p: Project): FileLink[] =>
  p.links?.map((l) => ('url' in l ? { label: l.label, url: l.url } : { label: l.label })) ??
  [
    ...(p.githubUrl ? [{ label: 'Source on GitHub ↗', url: p.githubUrl }] : []),
    ...(p.demoUrl ? [{ label: 'Live app ↗', url: p.demoUrl }] : []),
  ];

const learnedOf = (p: Project): string[] =>
  p.learnings?.trim()
    ? p.learnings.split('\n').map((l) => l.replace(/^\s*[-*]\s*/, '').trim()).filter(Boolean)
    : (p.learned ?? []);

type Draft<T extends FileDoc> = Omit<T, 'lineRow' | 'highlight' | 'code'> & { code?: string; lineCard?: { source: Card['source']; ref: string } };

const projectFile = (p: Project): Draft<ProjectFile> => {
  const major = p.tier === 'major';
  const opened = p.opened ?? (major && p.period ? formatMonth(p.period.start) : periodText(p));
  // (The admin's preview can pass a project that has no status yet.)
  const status = p.caseStatus ?? (major ? 'active' : 'learning');
  return {
    path: entryPath({ source: 'project', ref: p.slug }),
    kind: major ? 'major' : 'learning',
    group: major ? 'major' : 'learning',
    code: p.code,
    slug: p.slug,
    title: p.title,
    tagline: summaryOf(p),
    status,
    form: major
      ? [{ k: 'OPENED', v: opened }, { k: 'STATUS', v: capital(status) }, { k: 'ROLE', v: p.role ?? 'Solo build' }]
      : [{ k: 'DATE', v: opened }, { k: 'STATUS', v: 'Learning' }, { k: 'ROLE', v: p.role ?? 'Solo build' }],
    tags: [...(p.tags ?? [])],
    stack: (p.stackDetails ?? []).map((s) => ({ k: s.name, v: s.purpose })),
    architecture: p.architecture && { system: p.architecture.system, nodes: p.architecture.nodes.map((n) => n.label), note: p.architecture.note },
    concepts: p.concepts ?? [],
    problem: p.problem,
    approach: p.approach,
    highlights: p.highlights ?? [],
    learned: learnedOf(p),
    numbers: p.numbers ?? [],
    facts: p.facts ?? [],
    shots: (p.screenshots ?? []).flatMap((s) => (s.src ? [{ src: s.src, alt: s.alt, caption: s.caption }] : [])),
    video: p.video,
    links: projectLinks(p),
    repoUrl: p.githubUrl,
    repoLabel: p.repoLabel ?? 'README.md',
    readme: p.readme !== false,
    meta: projectMeta(p),
    lineCard: { source: 'project', ref: p.slug },
  };
};

const companyFiles = (w: Work): [Draft<CompanyFile>, ...Draft<RestrictedFile>[]] => {
  const path = workPath(w.slug);
  const code = w.caseFiles[0]?.code.split(' / ')[0];
  const company: Draft<CompanyFile> = {
    path,
    kind: 'company',
    group: 'company',
    code,
    title: w.company,
    tagline: w.tagline,
    status: 'restricted',
    form: [
      { k: 'PERIOD', v: formatPeriod(w.period) },
      { k: 'ROLE', v: w.role },
      ...(w.promotion ? [{ k: 'PROMOTED', v: formatMonth(w.promotion.date) }] : []),
      { k: 'MODE', v: w.mode },
    ],
    // A company has no tags of its own: the first tag of each of its case files.
    tags: unique(w.caseFiles.flatMap((c) => c.tags.slice(0, 1))),
    files: w.caseFiles.map((c) => ({ path: caseFilePath(w.slug, c.slug), code: c.code, title: c.title, tagline: c.tagline, when: formatPeriod(c.period) })),
    meta: plainMeta(path, w.company, w.tagline),
    lineCard: { source: 'work', ref: w.slug },
  };
  const files = w.caseFiles.map((c): Draft<RestrictedFile> => {
    const filePathOf = caseFilePath(w.slug, c.slug);
    return {
      path: filePathOf,
      kind: 'restricted',
      group: 'case-file',
      code: c.code,
      title: c.title,
      tagline: c.tagline,
      status: 'restricted',
      form: [{ k: 'PERIOD', v: formatPeriod(c.period) }, { k: 'COMPANY', v: w.company }, { k: 'ROLE', v: c.roleLine }],
      tags: [...c.tags],
      company: { path, title: w.company },
      stack: [...c.stack],
      topics: [...c.topics],
      learned: [...c.learned],
      decisions: [...c.decisions],
      flow: { nodes: [...c.flow.nodes], note: c.flow.note },
      links: (c.links ?? []).map((l) => ('url' in l ? { label: l.label, url: l.url } : { label: l.label })),
      meta: plainMeta(filePathOf, c.title, c.tagline),
      lineCard: { source: 'work', ref: w.slug },
    };
  });
  return [company, ...files];
};

const timelineFile = (t: TimelineItem): Draft<RecordFile> => {
  const ref = t.slug ?? t.id;
  const path = filePath(ref);
  const event = t.type === 'HACKATHON';
  const result = t.facts?.find((f) => f.k === 'result')?.v;
  const overview = t.overview ?? t.description;
  const form: Field[] = event
    ? [{ k: 'DATE', v: t.date }, ...(t.role ? [{ k: 'ROLE', v: t.role }] : []), { k: 'RESULT', v: result ?? 'Participation' }]
    : t.future
      ? [{ k: 'FROM', v: t.date }, ...(t.role ?? t.remarks ? [{ k: 'ROLE', v: (t.role ?? t.remarks) as string }] : [])]
      : [{ k: 'DATE', v: t.date }, { k: 'TYPE', v: t.type === 'EDUCATION' ? 'Education' : 'Work' }];
  return {
    path,
    kind: event ? 'event' : 'record',
    group: event ? 'hackathon' : t.type === 'EDUCATION' ? 'education' : 'milestone',
    title: t.title,
    tagline: lineSubtitle(t),
    status: t.future ? 'future' : 'record',
    form,
    tags: event ? [...(t.skills ?? [])] : [],
    overview,
    facts: t.facts ?? [],
    links: [],
    meta: plainMeta(path, t.title, recordText(lineSubtitle(t), overview)),
    lineCard: { source: 'timeline', ref },
  };
};

const ACHIEVEMENT_TYPE: Record<Achievement['category'], string> = { certification: 'Certificate', hackathon: 'Hackathon', award: 'Award', other: 'Achievement' };

const achievementFile = (a: Achievement): Draft<RecordFile> => {
  const ref = a.slug ?? a.id;
  const path = filePath(ref);
  const when = formatMonth(a.date);
  const cert = a.category === 'certification';
  return {
    path,
    kind: a.category === 'hackathon' ? 'event' : 'record',
    group: cert ? 'certificate' : a.category === 'hackathon' ? 'hackathon' : 'milestone',
    title: a.title,
    tagline: achievementTagline(a),
    status: a.future ? 'future' : 'record',
    form: [...(a.issuer ? [{ k: 'ISSUER', v: a.issuer }] : []), { k: 'DATE', v: when }, { k: 'TYPE', v: ACHIEVEMENT_TYPE[a.category] }],
    tags: [],
    overview: a.overview,
    facts: a.facts ?? [...(a.issuer ? [{ k: 'issuer', v: a.issuer }] : []), { k: 'date', v: when }],
    links: a.credentialUrl ? [{ label: a.credentialLabel ?? 'View the certificate ↗', url: a.credentialUrl }] : [],
    meta: plainMeta(path, a.title, recordText(achievementTagline(a), a.overview)),
    lineCard: { source: 'achievement', ref },
  };
};

const nowFile = (site: FilesContent['site']): Draft<RecordFile> => {
  const path = filePath(NOW_REF);
  return {
    path,
    kind: 'record',
    group: 'milestone',
    title: 'Now',
    tagline: site.now.tagline,
    status: 'record',
    form: [{ k: 'DATE', v: formatMonth(site.asOf) }, { k: 'TYPE', v: 'Milestone' }],
    tags: [],
    overview: site.now.overview,
    facts: [...site.now.facts],
    links: [],
    meta: plainMeta(path, 'Now', recordText(site.statusLine, site.now.overview)),
    lineCard: { source: 'now', ref: NOW_REF },
  };
};

const CODE_PREFIX: Partial<Record<FileGroup, string>> = { hackathon: 'H', education: 'E', certificate: 'C', milestone: 'M' };

// Every case file, each group in the order of the line (newest first). Case files are not on the
// line: they follow their company, in the order work.json lists them.
export const buildFiles = (content: FilesContent): FileDoc[] => {
  const companies = new Set(content.work.map((w) => w.slug));
  const drafts: Draft<FileDoc>[] = [
    ...content.projects.map(projectFile),
    ...content.work.flatMap(companyFiles),
    ...content.timeline.filter((t) => !(t.type === 'WORK' && t.slug && companies.has(t.slug))).map(timelineFile),
    ...content.achievements.map(achievementFile),
    nowFile(content.site),
  ];

  const line = buildLine(content, { detail: 'everything' });
  const cards = line.rows.flatMap((r) => (r.type === 'stop' || r.type === 'branch' ? [r.card] : []));
  const position = new Map(cards.map((c, i) => [lineRowId(c), i]));
  const major = new Map(cards.map((c) => [lineRowId(c), c.major]));
  const at = (d: Draft<FileDoc>) => (d.lineCard ? (position.get(lineRowId(d.lineCard)) ?? Infinity) : Infinity);
  // A stable sort keeps a company's case files in their order.
  const sorted = drafts.map((d, i) => ({ d, i })).sort((a, b) => at(a.d) - at(b.d) || a.i - b.i).map(({ d }) => d);

  const groupSize = new Map<FileGroup, number>();
  for (const d of sorted) groupSize.set(d.group, (groupSize.get(d.group) ?? 0) + 1);
  const seen = new Map<FileGroup, number>();
  return sorted.map((d) => {
    const n = (seen.get(d.group) ?? 0) + 1;
    seen.set(d.group, n);
    const { lineCard, ...rest } = d;
    const row = lineCard ? lineRowId(lineCard) : '';
    // Files with no code of their own are numbered oldest first, like the projects: H-01 is the first hackathon.
    const prefix = CODE_PREFIX[d.group] ?? 'F';
    const code = d.code ?? `${prefix}-${String((groupSize.get(d.group) as number) - n + 1).padStart(2, '0')}`;
    return { ...rest, code, lineRow: row, highlight: major.get(row) ?? false } as FileDoc;
  });
};

// One project's file on its own, for the admin's live preview of a project being edited.
export const projectDoc = (p: Project): ProjectFile => {
  const { lineCard, ...draft } = projectFile(p);
  return { ...draft, code: draft.code ?? 'P-??', lineRow: lineCard ? lineRowId(lineCard) : '', highlight: p.tier === 'major' };
};

export const findFile = (docs: readonly FileDoc[], pathname: string): FileDoc | undefined => {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return docs.find((d) => d.path === path);
};

// The file after `doc` in its group, wrapping round to the first; none when the group has one file.
export const nextFile = (docs: readonly FileDoc[], doc: FileDoc): FileDoc | undefined => {
  const group = docs.filter((d) => d.group === doc.group);
  if (group.length < 2) return undefined;
  return group[(group.indexOf(doc) + 1) % group.length];
};

// The sheet named in the URL (?sheet=stack), when the file has it; otherwise the cover.
export const sheetOf = (doc: FileDoc, value: string | null): SheetId => {
  const sheets = SHEETS[doc.kind];
  return value && (sheets as readonly string[]).includes(value) ? (value as SheetId) : 'cover';
};
