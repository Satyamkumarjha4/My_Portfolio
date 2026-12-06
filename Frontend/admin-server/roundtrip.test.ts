// @vitest-environment node
// The admin must be able to load and save every content file without dropping or reordering
// anything. Each file is read from disk, saved through the admin's serialiser, and diffed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contentSchemas, type ContentName } from '../src/content/schema.ts';
import { applyChange, serialize, type Item } from './content-store.ts';

const contentDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content');
const names = Object.keys(contentSchemas) as ContentName[];
const read = (name: ContentName) => fs.readFileSync(path.join(contentDir, `${name}.json`), 'utf8');

describe('admin round trip', () => {
  it('covers every content file', () => {
    const files = fs.readdirSync(contentDir).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
    expect(files.sort()).toEqual([...names].sort());
  });

  it.each(names)('%s.json: the serialiser reproduces the file', (name) => {
    expect(serialize(JSON.parse(read(name)))).toBe(read(name));
  });

  it.each(names)('%s.json: saving every record, as the request carries it, changes nothing', (name) => {
    const raw = read(name);
    let items = JSON.parse(raw) as Item[];
    for (const record of JSON.parse(raw) as Item[]) {
      items = applyChange(name, items, { action: 'update', item: JSON.parse(JSON.stringify(record)) }).next;
    }
    expect(serialize(items)).toBe(raw);
  });

  // zod drops what it does not know, so a field missing from the schema would show up here.
  it.each(names)('%s.json: has no field that the schema does not know', (name) => {
    const items = JSON.parse(read(name)) as Item[];
    expect(contentSchemas[name].parse(items)).toEqual(items);
  });
});
