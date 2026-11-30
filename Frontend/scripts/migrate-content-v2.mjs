// One-off migration of the content JSON to schema v2 (redesign phase 1).
//
//   node scripts/migrate-content-v2.mjs            dry run: prints what would change
//   node scripts/migrate-content-v2.mjs --write    writes projects.json and achievements.json
//
// It only ADDS and RENAMES keys, it never edits an existing value:
//   projects:      adds `slug` (generated from the title, with the overrides below)
//   achievements:  renames `certificate` -> `credentialUrl` (blank "" values are dropped),
//                  adds `issuer` (when the title names a known issuer) and `category`
// Titles are not touched. `summary`, `readme`, `featured` and `status` are never written.
//
// Before writing, it proves that every old value is still present and unchanged, and aborts
// otherwise. Re-running it is a no-op (existing slugs and categories are kept).
// This file is deleted again in redesign phase 3, once its output has been committed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const here = path.dirname(fileURLToPath(import.meta.url));
const CONTENT_DIR = path.resolve(here, '../src/content');

const { contentSchemas } = await import('../src/content/schema.ts');
const { slugify, uniqueSlug } = await import('../src/content/slug.ts');

// Slugs picked by the site owner (keyed by project id), instead of the long generated ones.
export const SLUG_OVERRIDES = {
  '0284fd78-516a-40a6-a2bd-ea8bf3733b24': 'binge-plus',
  '14cac00a-2185-4496-bf5a-3899a24418df': 'car-price-predictor',
  '7192512b-a703-4bc2-9965-772e04a99b06': 'contact-manager',
  'c86f03f6-3e3d-41ce-a493-de74ff53eb05': 'movie-buddy',
  '04a0a60a-ffe4-49a2-8c40-d1c73ce01080': 'tic-tac-toe-ai',
};

// Issuers recognised in an achievement title. Anything else gets no `issuer`.
const ISSUERS = [
  { name: 'Internshala', pattern: /internshala/i },
  { name: 'NPTEL', pattern: /nptel/i },
  { name: 'CBSE', pattern: /\bCBSE\b/ },
];
const CERTIFYING_ISSUERS = new Set(['Internshala', 'NPTEL']);

export const inferIssuer = (title) => ISSUERS.find((i) => i.pattern.test(title))?.name;

export const inferCategory = (title, issuer) => {
  if (issuer && CERTIFYING_ISSUERS.has(issuer)) return 'certification';
  if (/hackathon/i.test(title)) return 'hackathon';
  if (/top performer|award|winner/i.test(title)) return 'award';
  return 'other';
};

const fieldOrder = (name) => Object.keys(contentSchemas[name].element.shape);

// Known keys in schema order (existing keys keep their relative order), unknown keys last.
const inSchemaOrder = (name, record) => {
  const order = fieldOrder(name);
  const out = {};
  for (const key of order) if (key in record) out[key] = record[key];
  for (const key of Object.keys(record)) if (!(key in out)) out[key] = record[key];
  return out;
};

export const migrateProjects = (items, overrides = SLUG_OVERRIDES) => {
  const taken = items.map((p) => p.slug).filter(Boolean);
  return items.map((project) => {
    if (project.slug) return inSchemaOrder('projects', project);
    const slug = overrides[project.id] ?? uniqueSlug(slugify(project.title), taken);
    if (taken.includes(slug)) throw new Error(`slug "${slug}" (project ${project.id}) is already used`);
    taken.push(slug);
    return inSchemaOrder('projects', { ...project, slug });
  });
};

export const migrateAchievements = (items) =>
  items.map((achievement) => {
    const next = { ...achievement };
    if ('certificate' in next) {
      const url = next.certificate;
      delete next.certificate;
      if (typeof url === 'string' && url.trim() !== '' && !next.credentialUrl) next.credentialUrl = url;
    }
    if (!next.issuer) {
      const issuer = inferIssuer(next.title);
      if (issuer) next.issuer = issuer;
    }
    if (!next.category) next.category = inferCategory(next.title, next.issuer);
    return inSchemaOrder('achievements', next);
  });

// Every old key/value must still be there. Returns problems; empty = nothing changed.
// `renames` maps an old key to its new name. `droppable(key, value)` says which old values may
// disappear (the blank legacy certificate strings).
export const findChangedValues = (before, after, { renames = {}, droppable = () => false } = {}) => {
  const problems = [];
  let checked = 0;
  if (before.length !== after.length) problems.push(`record count ${before.length} -> ${after.length}`);
  before.forEach((old, i) => {
    const now = after[i];
    if (!now) return;
    for (const [key, value] of Object.entries(old)) {
      const newKey = renames[key] ?? key;
      checked++;
      if (!(newKey in now)) {
        if (!droppable(key, value)) problems.push(`[${i}] "${key}" was removed`);
      } else if (!isDeepStrictEqual(now[newKey], value)) {
        problems.push(`[${i}] "${key}" changed: ${JSON.stringify(value)} -> ${JSON.stringify(now[newKey])}`);
      }
    }
  });
  return { problems, checked };
};

const serialize = (items) => `${JSON.stringify(items, null, 2)}\n`;

const readJson = (file) => {
  const raw = fs.readFileSync(file, 'utf8');
  return { raw, items: JSON.parse(raw) };
};

export const migrate = ({ contentDir = CONTENT_DIR, write = false, log = console.log } = {}) => {
  const results = [];
  const jobs = [
    {
      name: 'projects',
      run: migrateProjects,
      verify: (b, a) => findChangedValues(b, a),
    },
    {
      name: 'achievements',
      run: migrateAchievements,
      verify: (b, a) =>
        findChangedValues(b, a, { renames: { certificate: 'credentialUrl' }, droppable: (key, v) => key === 'certificate' && v === '' }),
    },
  ];

  for (const job of jobs) {
    const file = path.join(contentDir, `${job.name}.json`);
    const { raw, items } = readJson(file);
    if (serialize(items) !== raw) log(`warning: ${job.name}.json is not in the canonical format, so its diff will include formatting changes`);
    const next = job.run(items);
    const { problems, checked } = job.verify(items, next);
    if (problems.length) throw new Error(`${job.name}.json: the migration would change existing values:\n  ${problems.join('\n  ')}`);
    const out = serialize(next);
    const changed = out !== raw;
    if (changed && write) fs.writeFileSync(file, out);
    results.push({ name: job.name, before: items, after: next, checked, changed });
  }
  return results;
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const write = process.argv.includes('--write');
  try {
    const results = migrate({ write });
    for (const r of results) {
      console.log(`${r.name}.json: ${r.changed ? (write ? 'migrated' : 'would change') : 'already migrated'}; ${r.checked} existing values checked, none changed`);
    }
    const projects = results.find((r) => r.name === 'projects').after;
    console.log('\nProject slugs:');
    for (const p of projects) console.log(`  ${p.slug.padEnd(22)} ${p.title}`);
    const achievements = results.find((r) => r.name === 'achievements').after;
    console.log('\nAchievement issuer / category:');
    for (const a of achievements) console.log(`  ${(a.issuer ?? '-').padEnd(12)} ${a.category.padEnd(14)} ${a.title}`);
    if (!write) console.log('\nDry run. Re-run with --write to save.');
  } catch (err) {
    console.error(`[migrate-content-v2] ${err.message}`);
    process.exit(1);
  }
}
