// Whole-file content checks shared by the build (scripts/validate-content.mjs) and the
// dev-only admin server (admin-server/publish.ts). Node runs this file directly via type
// stripping, so keep it to erasable TypeScript and use ".ts" on relative imports.
import { contentSchemas, isPlaceholder, PLACEHOLDER_MESSAGE, type ContentName, type Project, type TimelineItem, type Work } from './schema.ts';

export const CONTENT_NAMES = Object.keys(contentSchemas) as ContentName[];

export const isContentName = (value: string): value is ContentName =>
  (CONTENT_NAMES as string[]).includes(value);

export interface ImageRef {
  path: string; // where it sits in the record, e.g. "screenshots[1].src"
  ref: string;
}

const isRef = (v: unknown): v is string => typeof v === 'string' && v !== '';

// Every field of a record that may point at a file in public/ ("/project_images/x.png"),
// including the nested ones. Refs that are not local (http(s) URLs) are returned too; callers
// check `ref.startsWith('/')`.
export const imageRefsOf = (name: ContentName, record: Record<string, unknown>): ImageRef[] => {
  const out: ImageRef[] = [];
  const add = (path: string, ref: unknown) => {
    if (isRef(ref)) out.push({ path, ref });
  };
  if (name === 'projects') {
    add('imageUrl', record.imageUrl);
    add('architectureImage.src', (record.architectureImage as { src?: unknown } | undefined)?.src);
    const shots = record.screenshots;
    if (Array.isArray(shots)) shots.forEach((s, i) => add(`screenshots[${i}].src`, (s as { src?: unknown } | null)?.src));
  } else if (name === 'achievements') {
    add('image', record.image);
    add('credentialUrl', record.credentialUrl);
  } else if (name === 'site') {
    const photos = record.photos;
    if (Array.isArray(photos)) {
      photos.forEach((p, i) => {
        const photo = (p ?? {}) as { src?: unknown; small?: unknown };
        add(`photos[${i}].src`, photo.src);
        add(`photos[${i}].small`, photo.small);
      });
    }
    const t = (record.terminus as { photo?: { src?: unknown; small?: unknown } } | undefined)?.photo;
    add('terminus.photo.src', t?.src);
    add('terminus.photo.small', t?.small);
    add('resumeUrl', record.resumeUrl);
  }
  return out;
};

// Fields that must be unique across a file (besides `id`).
const UNIQUE_FIELDS: Partial<Record<ContentName, string[]>> = {
  projects: ['slug'],
  work: ['slug'],
};

// Rules a record has to meet beyond its shape. Each returns "path: message" strings.
const linkProblems = (p: Project): string[] => {
  if (!p.links) return [];
  const problems: string[] = [];
  for (const [kind, field, url] of [['repo', 'githubUrl', p.githubUrl], ['live', 'demoUrl', p.demoUrl]] as const) {
    const first = p.links.find((l) => l.kind === kind);
    if ((url ?? undefined) !== (first && 'url' in first ? first.url : undefined)) problems.push(`links: the "${kind}" link must be the same as ${field}`);
  }
  return problems;
};

// Work done at Astroraaga is described without any figures.
const NO_FIGURES = new Set(['astro']);
const figureProblems = (w: Work): string[] => {
  if (!NO_FIGURES.has(w.slug)) return [];
  return w.caseFiles.flatMap((c, i) => {
    const texts: [string, string[]][] = [
      ['title', [c.title]], ['tagline', [c.tagline]], ['roleLine', [c.roleLine]], ['stack', c.stack], ['topics', c.topics],
      ['learned', c.learned], ['decisions', c.decisions], ['flow', [...c.flow.nodes, c.flow.note ?? '']],
    ];
    return texts.filter(([, list]) => list.some((t) => /\d/.test(t))).map(([field]) => `caseFiles[${i}].${field}: no numbers in this company's case files`);
  });
};

// Every string in a record with no letter or digit in it (".", "-", "…"), wherever it is: the text
// fields' schema refuses these already; this catches any other string field too.
export const placeholdersIn = (value: unknown, at = ''): string[] => {
  if (typeof value === 'string') return isPlaceholder(value) ? [at] : [];
  if (Array.isArray(value)) return value.flatMap((v, i) => placeholdersIn(v, `${at}[${i}]`));
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => placeholdersIn(v, at ? `${at}.${k}` : k));
  return [];
};

const formatPath = (segments: readonly PropertyKey[]) =>
  segments
    .map((s) => (typeof s === 'number' ? `[${s}]` : `.${String(s)}`))
    .join('')
    .replace(/^\./, '');

/**
 * Validates one content file's parsed JSON. `fileExists(ref)` is asked about every image
 * ref that starts with "/" and must say whether public/<ref> exists.
 * Returns human-readable problems prefixed with "<name>.json: "; empty means valid.
 */
export const checkContent = (name: ContentName, data: unknown, fileExists: (ref: string) => boolean): string[] => {
  const file = `${name}.json`;
  const parsed = contentSchemas[name].safeParse(data);
  if (!parsed.success) {
    return parsed.error.issues.map((issue) => `${file}: ${formatPath(issue.path) || '(root)'}: ${issue.message}`);
  }

  const errors: string[] = [];
  const seen = new Map<string, number>();
  const uniques = UNIQUE_FIELDS[name] ?? [];
  const seenUnique = new Map<string, number>();
  parsed.data.forEach((record, i) => {
    const prev = seen.get(record.id);
    if (prev !== undefined) errors.push(`${file}: [${i}]: duplicate id "${record.id}" (also at [${prev}])`);
    else seen.set(record.id, i);

    for (const field of uniques) {
      const value = (record as Record<string, unknown>)[field];
      if (typeof value !== 'string') continue;
      const key = `${field}\0${value}`;
      const first = seenUnique.get(key);
      if (first !== undefined) errors.push(`${file}: [${i}].${field}: duplicate ${field} "${value}" (also at [${first}])`);
      else seenUnique.set(key, i);
    }

    const extra = name === 'projects' ? linkProblems(record as Project) : name === 'work' ? figureProblems(record as Work) : [];
    for (const problem of extra) errors.push(`${file}: [${i}].${problem}`);
    for (const path of placeholdersIn(record)) errors.push(`${file}: [${i}].${path}: ${PLACEHOLDER_MESSAGE}`);

    for (const { path, ref } of imageRefsOf(name, record as Record<string, unknown>)) {
      if (ref.startsWith('/') && !fileExists(ref)) {
        errors.push(`${file}: [${i}].${path}: "${ref}" does not exist in public/`);
      }
    }
  });
  return errors;
};

// Checks across files, for content that is deliberately in two places.
export const checkCrossContent = ({ timeline, work }: { timeline: TimelineItem[]; work: Work[] }): string[] => {
  const errors: string[] = [];
  timeline.forEach((t, i) => {
    if (t.type !== 'WORK' || !t.slug || t.future) return;
    const job = work.find((w) => w.slug === t.slug);
    if (!job) errors.push(`timeline.json: [${i}].slug: no entry "${t.slug}" in work.json`);
    else if (t.start !== job.period.start || (t.end ?? null) !== job.period.end) {
      errors.push(`timeline.json: [${i}]: start/end differ from the period of "${t.slug}" in work.json`);
    }
  });
  return errors;
};
