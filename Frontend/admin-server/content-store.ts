import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { contentSchemas, type ContentName } from '../src/content/schema.ts';
import { deriveStartDate } from '../src/content/derive.ts';
import { slugify, uniqueSlug } from '../src/content/slug.ts';
import { AdminError } from './errors.ts';

export type Item = Record<string, unknown> & { id: string };
export type Action = 'create' | 'update' | 'delete';

export const contentFile = (contentDir: string, name: ContentName) => path.join(contentDir, `${name}.json`);

export const hashOf = (raw: string | Buffer) => crypto.createHash('sha256').update(raw).digest('hex');

export const serialize = (items: unknown[]) => `${JSON.stringify(items, null, 2)}\n`;

export const readContent = async (contentDir: string, name: ContentName) => {
  const raw = await fs.readFile(contentFile(contentDir, name));
  const items = JSON.parse(raw.toString('utf8')) as Item[];
  if (!Array.isArray(items)) throw new AdminError(`${name}.json is not an array`, { status: 500, step: 'read' });
  return { raw, items, baseHash: hashOf(raw) };
};

// Field order of a content record, from its zod schema (keeps diffs and the file stable).
export const fieldOrder = (name: ContentName): string[] => Object.keys(contentSchemas[name].element.shape);

const isBlank = (v: unknown) =>
  v === undefined || v === null || (typeof v === 'string' && v.trim() === '') || (Array.isArray(v) && v.length === 0);

// Drops blank keys ('' / null) from objects inside an optional array or object, so an empty
// "caption" does not turn into "caption": "".
const stripBlankKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(stripBlankKeys);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        // `end: null` is a value ("still going"), not a blank
        .filter(([k, v]) => v !== undefined && (v !== null || k === 'end') && !(typeof v === 'string' && v.trim() === ''))
        .map(([k, v]) => [k, stripBlankKeys(v)])
    );
  }
  return value;
};

type Link = { label: string; url: string; kind: string };

// The admin form edits githubUrl and demoUrl; the matching entries of `links` follow them.
const syncLinks = (links: Link[], repoUrl: unknown, liveUrl: unknown): Link[] => {
  let out = [...links];
  for (const [kind, url, label] of [['repo', repoUrl, 'Source on GitHub ↗'], ['live', liveUrl, 'Live app ↗']] as const) {
    const i = out.findIndex((l) => l.kind === kind);
    if (isBlank(url)) out = i === -1 ? out : out.filter((_, j) => j !== i);
    else if (i === -1) out.push({ label, url: String(url).trim(), kind });
    else out[i] = { ...out[i], url: String(url).trim() };
  }
  return out;
};

// The v3 fields a project must have, for records made before the admin can edit them.
const projectDefaults = (input: Record<string, unknown>): Record<string, unknown> => {
  const tier = input.tier ?? (input.featured ? 'major' : 'learning');
  const caseStatus = input.caseStatus ?? (tier === 'learning' ? 'learning' : input.status === 'in-progress' ? 'active' : 'solved');
  const links = Array.isArray(input.links) ? syncLinks(input.links as Link[], input.githubUrl, input.demoUrl) : undefined;
  return { ...input, tier, caseStatus, ...(links ? { links } : {}) };
};

// Puts known fields in schema order; unknown fields are kept (at the end) so validation reports them.
// Blank optional fields ('', [], null) are dropped instead of being saved as empty values.
// `siblings` are the other records of the file (used to pick an unused project slug).
export const normalizeItem = (name: ContentName, raw: Record<string, unknown>, id: string, siblings: Item[] = []): Item => {
  const input = name === 'projects' ? projectDefaults(raw) : raw;
  const order = fieldOrder(name);
  const shape = contentSchemas[name].element.shape as Record<string, { isOptional: () => boolean }>;
  const out: Record<string, unknown> = {};
  for (const key of order) {
    if (key === 'id') out.id = id;
    else if (input[key] !== undefined) {
      if (isBlank(input[key]) && shape[key]?.isOptional()) continue;
      out[key] = shape[key]?.isOptional() ? stripBlankKeys(input[key]) : input[key];
    }
  }
  for (const key of Object.keys(input)) if (!order.includes(key)) out[key] = input[key];

  // Projects: a blank slug is made from the title (e.g. "Car Price App" -> "car-price-app").
  if (name === 'projects' && isBlank(out.slug) && typeof out.title === 'string') {
    const taken = siblings.filter((x) => x.id !== id).map((x) => String(x.slug ?? ''));
    out.slug = uniqueSlug(slugify(out.title), taken);
    // Keep the schema's key order (slug right after id).
    return normalizeItem(name, out, id, siblings);
  }

  // Timeline: an empty startDate is derived from the free-text label.
  if (name === 'timeline' && isBlank(out.startDate)) {
    out.startDate = typeof out.date === 'string' ? deriveStartDate(out.date) : null;
  }
  return out as Item;
};

export interface Change {
  next: Item[];
  before: Item | null;
  after: Item | null;
  id: string;
}

// Applies one create/update/delete to a copy of `items`. New items get a fresh UUID.
export const applyChange = (
  name: ContentName,
  items: Item[],
  { action, item, id }: { action: Action; item?: Record<string, unknown>; id?: string },
  newId: () => string = () => crypto.randomUUID()
): Change => {
  if (action === 'create') {
    if (!item) throw new AdminError('Missing item', { status: 400, step: 'validate' });
    const created = normalizeItem(name, item, newId(), items);
    return { next: [...items, created], before: null, after: created, id: created.id };
  }

  const targetId = action === 'update' ? (item?.id as string | undefined) : id;
  const index = items.findIndex((x) => x.id === targetId);
  if (!targetId || index === -1) {
    throw new AdminError(`No ${name} item with id "${targetId ?? ''}"`, { status: 404, step: 'validate' });
  }
  if (action === 'delete') {
    return { next: items.filter((_, i) => i !== index), before: items[index], after: null, id: targetId };
  }
  if (!item) throw new AdminError('Missing item', { status: 400, step: 'validate' });
  const updated = normalizeItem(name, item, targetId, items);
  const next = [...items];
  next[index] = updated;
  return { next, before: items[index], after: updated, id: targetId };
};

const RETRYABLE = new Set(['EPERM', 'EBUSY']);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface FsOps {
  writeFile: typeof fs.writeFile;
  rename: typeof fs.rename;
  rm: typeof fs.rm;
}

/**
 * Atomic write: temp file in the same directory, then rename over the target. The rename is
 * retried (3 attempts, 100 ms apart) on EPERM/EBUSY, which Windows raises when another
 * process (editor, antivirus, indexer) briefly holds the file. The temp file never lingers.
 */
export const writeAtomic = async (file: string, data: string | Buffer, ops: FsOps = fs, attempts = 3, backoffMs = 100) => {
  const tmp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.${crypto.randomUUID()}.tmp`);
  await ops.writeFile(tmp, data);
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        await ops.rename(tmp, file);
        return;
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code ?? '';
        if (!RETRYABLE.has(code) || attempt >= attempts) throw err;
        await sleep(backoffMs * attempt);
      }
    }
  } catch (err) {
    await ops.rm(tmp, { force: true });
    throw err;
  }
};
