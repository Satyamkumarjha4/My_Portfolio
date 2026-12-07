// The logic of the schema-driven editor (RecordEditor.tsx): the form of a content record is read from
// the same zod schema the build validates it with (src/content/schema.ts, as JSON Schema), so every
// field the site uses has a field here, and the form checks it the way the build will. Kept free of
// React so it can be unit-tested.
import { z } from 'zod';
import { contentSchemas, type ContentName } from '../../content/schema';

export interface JsonSchema {
  type?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  anyOf?: JsonSchema[];
  enum?: (string | number)[];
  const?: unknown;
  maxLength?: number;
  minLength?: number;
  pattern?: string;
  format?: string;
  minimum?: number;
  maximum?: number;
  minItems?: number;
  maxItems?: number;
}

export type Path = (string | number)[];
export type Json = string | number | boolean | null | undefined | Json[] | { [k: string]: Json };
export type Obj = { [k: string]: Json };

// One record's schema, as JSON Schema.
export const recordSchema = (name: ContentName): JsonSchema =>
  z.toJSONSchema(contentSchemas[name].element, { unrepresentable: 'any' }) as JsonSchema;

const MONTH_PATTERN = '^\\d{4}-(0[1-9]|1[0-2])$';

export type Kind =
  | { kind: 'text'; long: boolean; max?: number }
  | { kind: 'month' }
  | { kind: 'enum'; options: (string | number)[] }
  | { kind: 'number'; integer: boolean; min?: number; max?: number }
  | { kind: 'boolean' }
  | { kind: 'stringList'; max?: number; itemMax?: number }
  | { kind: 'objectList'; item: JsonSchema; max?: number; min?: number }
  | { kind: 'object'; schema: JsonSchema }
  // `false` (off), absent (automatic) or an object: the README of a project.
  | { kind: 'offOrObject'; schema: JsonSchema }
  // One of several object shapes: a link or a note among a project's links.
  | { kind: 'variant'; options: JsonSchema[] }
  | { kind: 'constant'; value: unknown }
  | { kind: 'unknown' };

export interface FieldInfo {
  kind: Kind;
  nullable: boolean;
}

export const fieldInfo = (schema: JsonSchema): FieldInfo => {
  if (schema.anyOf) {
    const rest = schema.anyOf.filter((s) => s.type !== 'null');
    const nullable = rest.length < schema.anyOf.length;
    if (rest.length === 1) return { ...fieldInfo(rest[0]), nullable };
    if (rest.every((s) => s.type === 'string')) return { kind: { kind: 'text', long: false, max: Math.max(...rest.map((s) => s.maxLength ?? 0)) || undefined }, nullable };
    const off = rest.find((s) => s.const === false);
    const obj = rest.find((s) => s.type === 'object');
    if (off && obj && rest.length === 2) return { kind: { kind: 'offOrObject', schema: obj }, nullable };
    if (rest.every((s) => s.type === 'object')) return { kind: { kind: 'variant', options: rest }, nullable };
    return { kind: { kind: 'unknown' }, nullable };
  }
  if (schema.const !== undefined) return { kind: { kind: 'constant', value: schema.const }, nullable: false };
  switch (schema.type) {
    case 'string':
      if (schema.enum) return { kind: { kind: 'enum', options: schema.enum }, nullable: false };
      if (schema.pattern === MONTH_PATTERN) return { kind: { kind: 'month' }, nullable: false };
      return { kind: { kind: 'text', long: (schema.maxLength ?? 0) >= 300, max: schema.maxLength }, nullable: false };
    case 'number':
    case 'integer':
      return { kind: { kind: 'number', integer: schema.type === 'integer', min: schema.minimum, max: schema.maximum }, nullable: false };
    case 'boolean':
      return { kind: { kind: 'boolean' }, nullable: false };
    case 'array': {
      const item = schema.items ?? {};
      if (item.type === 'string' && !item.enum) return { kind: { kind: 'stringList', max: schema.maxItems, itemMax: item.maxLength }, nullable: false };
      return { kind: { kind: 'objectList', item, max: schema.maxItems, min: schema.minItems }, nullable: false };
    }
    case 'object':
      return { kind: { kind: 'object', schema }, nullable: false };
    default:
      return { kind: { kind: 'unknown' }, nullable: false };
  }
};

// The variant of `value` among `options`: the one whose constants it matches.
export const variantOf = (options: JsonSchema[], value: unknown): number => {
  const v = (value ?? {}) as Obj;
  const matches = (s: JsonSchema) => Object.entries(s.properties ?? {}).every(([k, p]) => p.const === undefined || v[k] === p.const);
  const withConst = options.findIndex((s) => Object.values(s.properties ?? {}).some((p) => p.const !== undefined) && matches(s));
  if (withConst !== -1) return withConst;
  const plain = options.findIndex((s) => !Object.values(s.properties ?? {}).some((p) => p.const !== undefined));
  return plain === -1 ? 0 : plain;
};

// A new, empty value of a schema: what "Add" puts in a list.
export const blankFor = (schema: JsonSchema): Json => {
  const { kind, nullable } = fieldInfo(schema);
  switch (kind.kind) {
    case 'text':
    case 'month':
      return nullable ? null : '';
    case 'enum':
      return kind.options[0];
    case 'number':
      return undefined;
    case 'boolean':
      return false;
    case 'stringList':
    case 'objectList':
      return [];
    case 'object':
      return Object.fromEntries((kind.schema.required ?? []).map((k) => [k, blankFor(kind.schema.properties![k])]));
    case 'variant':
      return blankFor(kind.options[0]);
    case 'constant':
      return kind.value as Json;
    default:
      return undefined;
  }
};

// The value as it will be saved: text trimmed of nothing (the schema trims), blank optional text and
// empty rows of a list dropped; optional values that were absent stay absent. `required` says
// whether the key must be there.
export const prune = (value: Json): Json => {
  if (Array.isArray(value)) return value.filter((v) => !(typeof v === 'string' && v.trim() === '')).map(prune);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, prune(v)]));
  }
  return value;
};

export const getAt = (value: Json, path: Path): Json => path.reduce<Json>((v, k) => (v && typeof v === 'object' ? (v as Obj)[k as string] : undefined), value);

export const setAt = (value: Json, path: Path, next: Json): Json => {
  if (!path.length) return next;
  const [k, ...rest] = path;
  if (typeof k === 'number') {
    const list = Array.isArray(value) ? [...value] : [];
    list[k] = setAt(list[k], rest, next);
    return list;
  }
  const obj: Obj = value && typeof value === 'object' && !Array.isArray(value) ? { ...value } : {};
  const v = setAt(obj[k], rest, next);
  if (v === undefined) delete obj[k];
  else obj[k] = v;
  return obj;
};

export const pathKey = (path: Path) => path.map((p) => (typeof p === 'number' ? `[${p}]` : `.${p}`)).join('').replace(/^\./, '');

// The problems the schema finds in a record, by field ("photos[1].alt" -> ["Too small: ..."]).
export const problemsOf = (name: ContentName, record: Json): Map<string, string[]> => {
  const out = new Map<string, string[]>();
  const parsed = contentSchemas[name].element.safeParse(prune(record));
  if (parsed.success) return out;
  for (const issue of parsed.error.issues) {
    const key = pathKey(issue.path as Path);
    out.set(key, [...(out.get(key) ?? []), friendly(issue.message)]);
  }
  return out;
};

// Under an optional field: it can be saved empty, and the site then shows nothing for it.
export const OPTIONAL_HINT = 'Leave empty to hide.';

// zod's messages, in words.
export const friendly = (message: string) =>
  message
    .replace(/^Too small: expected string to have >=1 characters$/, 'Required')
    .replace(/^Invalid input: expected (\w+), received undefined$/, 'Required')
    .replace(/^Too big: expected string to have <=(\d+) characters$/, 'At most $1 characters')
    .replace(/^Too big: expected array to have <=(\d+) items$/, 'At most $1')
    .replace(/^Too small: expected array to have >=(\d+) items$/, 'At least $1')
    .replace(/^Invalid string: must match pattern .*$/, 'Not in the right form');

// Field names in words. The home page's fields say where they show.
const LABELS: Record<string, string> = {
  statusLine: 'Status line (over the name)',
  bio: 'Intro',
  photos: 'Hero photos (top first)',
  asOf: 'Content true as of (month; where “Now” sits on the line)',
  now: '“Now” stop',
  journeyIntro: 'Journey intro',
  terminus: 'Terminus (the end of the page)',
  label: 'Label',
  line: 'Intro line',
  workOnTitle: '“What I work on” title',
  workOn: '“What I work on” points',
  emailLabel: 'Email button',
  resumeLabel: 'Résumé button',
  resumeShortLabel: 'Résumé button on narrow phones',
  footer: 'Colophon (above the end card)',
  resumeUrl: 'Résumé (a link, or upload a PDF)',
  src: 'Image',
  small: 'Small copy',
  alt: 'Alt text (what the picture shows)',
  edge: 'Colour of the bottom edge',
  position: 'Position (what stays in view)',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  url: 'URL',
  k: 'Key',
  v: 'Value',
  lineTitle: 'Title on the line',
  caseStatus: 'Case status',
  caseFiles: 'Case files',
  imageUrl: 'Card image',
  imageAlt: 'Card image alt text',
  githubUrl: 'GitHub URL',
  demoUrl: 'Live demo URL',
  techStack: 'Tech stack (toolkit names)',
  skills: 'Skills (toolkit names)',
  stack: 'Stack (toolkit names)',
  iconName: 'Icon name',
  order: 'Order in its group',
};

export const labelOf = (key: string | number) =>
  typeof key === 'number' ? `#${key + 1}` : LABELS[key] ?? key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());

// The home page's fields, in groups, in the order the page shows them.
export const SITE_GROUPS: { title: string; keys: string[] }[] = [
  { title: 'Hero', keys: ['statusLine', 'bio', 'photos'] },
  { title: 'Now', keys: ['asOf', 'now'] },
  { title: 'Journey', keys: ['journeyIntro'] },
  { title: 'Terminus', keys: ['terminus'] },
  { title: 'Contact', keys: ['email', 'location', 'linkedin', 'github'] },
  { title: 'Résumé', keys: ['resumeUrl'] },
  { title: 'Colophon', keys: ['footer'] },
];

// Fields that hold toolkit names (they tie a stop of the journey to the toolkit's skills).
export const SKILL_LISTS = new Set(['techStack', 'skills', 'stack']);
// Text fields that point at a picture in public/ (or a URL), with an upload button.
export const IMAGE_FIELDS = new Set(['src', 'imageUrl', 'image']);

// A record's name in the list.
export const titleOf = (name: ContentName, record: Obj): string =>
  String(name === 'site' ? 'Home page' : record.title ?? record.name ?? record.company ?? record.id ?? '(untitled)');

// Where a record shows on the site (the dev server's own pages).
export const pageOf = (name: ContentName, record: Obj): string => {
  const slug = typeof record.slug === 'string' ? record.slug : '';
  switch (name) {
    case 'site':
      return '/';
    case 'projects':
      return slug ? `/projects/${slug}` : '/#journey';
    case 'work':
      return slug ? `/work/${slug}` : '/#journey';
    case 'techStacks':
      return '/#toolkit';
    default:
      return slug ? `/file/${slug}` : '/#journey';
  }
};

// The editor's content files, in the order of the menu.
export const EDITABLE: { name: ContentName; title: string; description: string }[] = [
  { name: 'site', title: 'Home page', description: 'Hero, Now, journey intro, terminus, contact details, résumé, colophon' },
  { name: 'timeline', title: 'Journey: timeline', description: 'Education, hackathons and work stops: dates, highlight, tagline, skills, facts' },
  { name: 'work', title: 'Journey: work & case files', description: 'Companies, roles, periods and each case file' },
  { name: 'projects', title: 'Journey: projects', description: 'Every field of a project’s case file, its pictures and links' },
  { name: 'achievements', title: 'Journey: achievements', description: 'Certificates and awards: dates, highlight, facts, picture' },
  { name: 'techStacks', title: 'Toolkit', description: 'Skills, their groups and order' },
];
