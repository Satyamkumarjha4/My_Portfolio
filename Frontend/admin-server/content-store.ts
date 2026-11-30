import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { contentSchemas, type ContentName } from '../src/content/schema.ts';
import { deriveStartDate } from '../src/content/derive.ts';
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

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

// Puts known fields in schema order; unknown fields are kept (at the end) so validation reports them.
export const normalizeItem = (name: ContentName, input: Record<string, unknown>, id: string): Item => {
  const order = fieldOrder(name);
  const out: Record<string, unknown> = {};
  for (const key of order) {
    if (key === 'id') out.id = id;
    else if (input[key] !== undefined) out[key] = input[key];
  }
  for (const key of Object.keys(input)) if (!(key in out) && key !== 'id') out[key] = input[key];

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
    const created = normalizeItem(name, item, newId());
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
  const updated = normalizeItem(name, item, targetId);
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
