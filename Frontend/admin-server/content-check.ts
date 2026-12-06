// The content guard (scripts/content-guard.mjs, the same hard-coded list the build uses) run on one
// change before it is saved: every piece of text in it, field by field. A problem names the field,
// never the term or the number.
import { FORBIDDEN_TERMS, findForbidden, findPhones } from '../scripts/content-guard.mjs';

export const FORBIDDEN_MESSAGE = 'has a word or name that must not be published. Take it out and save again.';
export const PHONE_MESSAGE = 'looks like a phone number (10 or more digits). Phone numbers are never published.';

const fieldPath = (parent: string, key: string | number) => (typeof key === 'number' ? `${parent}[${key}]` : parent ? `${parent}.${key}` : key);

// "field: problem" for every string in `value` (keys included) that the guard refuses.
export const guardProblems = (value: unknown, at = '', terms: Set<string> = FORBIDDEN_TERMS): string[] => {
  if (typeof value === 'string') {
    const where = at || '(text)';
    const out: string[] = [];
    if (findForbidden(value, terms).length) out.push(`${where}: ${FORBIDDEN_MESSAGE}`);
    if (findPhones(value).length) out.push(`${where}: ${PHONE_MESSAGE}`);
    return out;
  }
  if (Array.isArray(value)) return value.flatMap((v, i) => guardProblems(v, fieldPath(at, i), terms));
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => [
      ...(findForbidden(k, terms).length ? [`${fieldPath(at, k)}: the field name ${FORBIDDEN_MESSAGE}`] : []),
      ...guardProblems(v, fieldPath(at, k), terms),
    ]);
  }
  return [];
};
