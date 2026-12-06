import { describe, expect, it } from 'vitest';
import siteContent from '../../content/site.json';
import type { ContentName } from '../../content/schema';
import { blankFor, EDITABLE, fieldInfo, getAt, pageOf, problemsOf, prune, recordSchema, setAt, SITE_GROUPS, variantOf, type JsonSchema, type Obj } from './schemaForm';

// Every field below a schema, with the kind of form field it gets.
const kinds = (schema: JsonSchema, at = ''): [string, string][] =>
  Object.entries(schema.properties ?? {}).flatMap(([k, s]) => {
    const { kind } = fieldInfo(s);
    const here: [string, string] = [`${at}${k}`, kind.kind];
    if (kind.kind === 'object' || kind.kind === 'offOrObject') return [here, ...kinds(kind.schema, `${at}${k}.`)];
    if (kind.kind === 'objectList') return [here, ...kinds(kind.item.anyOf ? { properties: {} } : kind.item, `${at}${k}[].`)];
    if (kind.kind === 'variant') return [here, ...kind.options.flatMap((o) => kinds(o, `${at}${k}|.`))];
    return [here];
  });

describe('the editor covers every field of every content file', () => {
  it.each(EDITABLE.map((e) => e.name))('%s: each field has a form field of its own kind (none falls back to raw JSON)', (name) => {
    const all = kinds(recordSchema(name as ContentName));
    expect(all.length).toBeGreaterThan(3);
    expect(all.filter(([, k]) => k === 'unknown')).toEqual([]);
  });

  it('the home page: its groups hold every field, once', () => {
    const keys = Object.keys(recordSchema('site').properties!).filter((k) => k !== 'id');
    expect(SITE_GROUPS.flatMap((g) => g.keys).sort()).toEqual(keys.sort());
    const all = Object.fromEntries(kinds(recordSchema('site')));
    expect(all).toMatchObject({
      statusLine: 'text', roleLine: 'text', bio: 'text', photos: 'objectList', 'photos[].alt': 'text', asOf: 'month',
      'terminus.workOn': 'stringList', 'terminus.photo': 'object', 'terminus.photo.width': 'number', email: 'text', resumeUrl: 'text',
    });
    expect(Object.keys(all).some((k) => /phone/i.test(k))).toBe(false);
  });

  it('journey records: switches, months, choices, lists of skills, case files', () => {
    expect(Object.fromEntries(kinds(recordSchema('timeline')))).toMatchObject({ highlight: 'boolean', start: 'month', end: 'month', type: 'enum', skills: 'stringList', facts: 'objectList' });
    expect(Object.fromEntries(kinds(recordSchema('work')))).toMatchObject({ caseFiles: 'objectList', 'caseFiles[].skills': 'stringList', 'caseFiles[].flow': 'object', 'period.end': 'month' });
    expect(Object.fromEntries(kinds(recordSchema('projects')))).toMatchObject({ tier: 'enum', readme: 'offOrObject', links: 'objectList', screenshots: 'objectList', architecture: 'object', video: 'object' });
    expect(Object.fromEntries(kinds(recordSchema('techStacks')))).toMatchObject({ category: 'enum', order: 'number' });
  });
});

describe('the form’s values', () => {
  it('validates with the site’s own schema, by field, in words', () => {
    const [site] = siteContent as Obj[];
    expect(problemsOf('site', site).size).toBe(0);
    const broken = setAt(setAt(site, ['photos', 1, 'alt'], ''), ['email'], 'nope') as Obj;
    const problems = problemsOf('site', broken);
    expect(problems.get('photos[1].alt')).toEqual(['Required']);
    expect(problems.get('email')?.[0]).toBeTruthy();
    expect(problemsOf('site', { ...site, phone: '1' }).get('')?.[0]).toMatch(/phone/);
  });

  it('prune drops absent keys and blank rows of a list, and keeps the rest', () => {
    expect(prune({ a: 'x', b: undefined, list: ['one', ' ', ''], deep: { c: undefined, d: null, e: false } })).toEqual({ a: 'x', list: ['one'], deep: { d: null, e: false } });
  });

  it('setAt and getAt follow a path through objects and lists, without changing the original', () => {
    const before = { photos: [{ src: '/a' }, { src: '/b' }] } as Obj;
    const after = setAt(before, ['photos', 1, 'alt'], 'B') as Obj;
    expect(getAt(after, ['photos', 1])).toEqual({ src: '/b', alt: 'B' });
    expect(getAt(before, ['photos', 1])).toEqual({ src: '/b' });
    expect(getAt(setAt(after, ['photos', 1, 'alt'], undefined), ['photos', 1])).toEqual({ src: '/b' });
  });

  it('a new item of a list starts with its required fields, empty', () => {
    const site = recordSchema('site');
    expect(blankFor(site.properties!.photos.items!)).toEqual({ src: '', small: '', alt: '' });
    const work = recordSchema('work');
    expect(blankFor(work.properties!.period)).toEqual({ start: '', end: null });
  });

  it('a link or a note: the variant follows the value', () => {
    const links = fieldInfo(recordSchema('projects').properties!.links).kind;
    if (links.kind !== 'objectList') throw new Error('links is a list');
    const variant = fieldInfo(links.item).kind;
    if (variant.kind !== 'variant') throw new Error('a link is a variant');
    expect(variantOf(variant.options, { label: 'x', kind: 'note' })).toBe(1);
    expect(variantOf(variant.options, { label: 'x', url: 'https://x', kind: 'repo' })).toBe(0);
  });

  it('“View on the site” opens the page the record is on', () => {
    expect(pageOf('site', {})).toBe('/');
    expect(pageOf('projects', { slug: 'socra' })).toBe('/projects/socra');
    expect(pageOf('work', { slug: 'astro' })).toBe('/work/astro');
    expect(pageOf('timeline', { slug: 'mait' })).toBe('/file/mait');
    expect(pageOf('techStacks', {})).toBe('/#toolkit');
  });
});
