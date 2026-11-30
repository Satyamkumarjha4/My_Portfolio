// Whole-file content checks shared by the build (scripts/validate-content.mjs) and the
// dev-only admin server (admin-server/publish.ts). Node runs this file directly via type
// stripping, so keep it to erasable TypeScript and use ".ts" on relative imports.
import { contentSchemas, type ContentName } from './schema.ts';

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
    add('architecture.src', (record.architecture as { src?: unknown } | undefined)?.src);
    const shots = record.screenshots;
    if (Array.isArray(shots)) shots.forEach((s, i) => add(`screenshots[${i}].src`, (s as { src?: unknown } | null)?.src));
  } else if (name === 'achievements') {
    add('image', record.image);
    add('credentialUrl', record.credentialUrl);
  }
  return out;
};

// Fields that must be unique across a file (besides `id`).
const UNIQUE_FIELDS: Partial<Record<ContentName, string[]>> = {
  projects: ['slug'],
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

    for (const { path, ref } of imageRefsOf(name, record as Record<string, unknown>)) {
      if (ref.startsWith('/') && !fileExists(ref)) {
        errors.push(`${file}: [${i}].${path}: "${ref}" does not exist in public/`);
      }
    }
  });
  return errors;
};
