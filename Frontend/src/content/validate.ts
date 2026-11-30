// Whole-file content checks shared by the build (scripts/validate-content.mjs) and the
// dev-only admin server (admin-server/publish.ts). Node runs this file directly via type
// stripping, so keep it to erasable TypeScript and use ".ts" on relative imports.
import { contentSchemas, type ContentName } from './schema.ts';

export const CONTENT_NAMES = Object.keys(contentSchemas) as ContentName[];

export const isContentName = (value: string): value is ContentName =>
  (CONTENT_NAMES as string[]).includes(value);

// Record fields that may hold a public/ path ("/project_images/x.png").
export const IMAGE_FIELDS: Partial<Record<ContentName, string[]>> = {
  projects: ['imageUrl'],
  achievements: ['certificate'],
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
  parsed.data.forEach((record, i) => {
    const prev = seen.get(record.id);
    if (prev !== undefined) errors.push(`${file}: [${i}]: duplicate id "${record.id}" (also at [${prev}])`);
    else seen.set(record.id, i);

    for (const field of IMAGE_FIELDS[name] ?? []) {
      const ref = (record as Record<string, unknown>)[field];
      if (typeof ref === 'string' && ref.startsWith('/') && !fileExists(ref)) {
        errors.push(`${file}: [${i}].${field}: "${ref}" does not exist in public/`);
      }
    }
  });
  return errors;
};
