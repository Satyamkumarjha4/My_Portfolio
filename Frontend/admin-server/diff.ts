import type { ContentName } from '../src/content/schema.ts';
import { fieldOrder, type Action, type Item } from './content-store.ts';

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

// Field-level before/after for one item. A missing side (create/delete) is null.
export const diffItems = (name: ContentName, before: Item | null, after: Item | null): FieldChange[] => {
  const order = fieldOrder(name);
  const keys = [...order, ...new Set([...Object.keys(before ?? {}), ...Object.keys(after ?? {})])].filter(
    (k, i, all) => all.indexOf(k) === i
  );
  const changes: FieldChange[] = [];
  for (const field of keys) {
    const b = before ? before[field] : undefined;
    const a = after ? after[field] : undefined;
    if (before && after && same(a, b)) continue;
    if (!before && a === undefined) continue;
    if (!after && b === undefined) continue;
    changes.push({ field, before: b ?? null, after: a ?? null });
  }
  return changes;
};

const VERBS: Record<Action, string> = { create: 'add', update: 'update', delete: 'remove' };
const MAX_LABEL = 60;

export const itemLabel = (item: Item | null): string => {
  const raw = String(item?.title ?? item?.name ?? item?.id ?? '').trim();
  return raw.length > MAX_LABEL ? `${raw.slice(0, MAX_LABEL - 1)}…` : raw;
};

// e.g. content(projects): update 'Car Price Prediction'
export const defaultMessage = (name: ContentName, action: Action, item: Item | null) =>
  `content(${name}): ${VERBS[action]} '${itemLabel(item).replace(/'/g, '’')}'`;

// Commit messages are user input; they go to git via execFile (no shell), but still keep
// them sane: non-empty, no NUL, bounded length.
export const checkMessage = (message: unknown): string | null => {
  if (typeof message !== 'string' || !message.trim()) return 'Commit message is required';
  if (message.includes('\0')) return 'Commit message contains a NUL character';
  if (message.length > 2000) return 'Commit message is too long (max 2000 characters)';
  return null;
};
