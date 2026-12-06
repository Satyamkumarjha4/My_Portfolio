import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { listPhotos, photosPresentPlugin } from './photos-present.mjs';

const dirs = [];
afterEach(() => dirs.splice(0).forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

describe('virtual:photos-present', () => {
  it('lists the files in public/photos/, read again on every load (so the dev server sees an upload)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'photos-'));
    dirs.push(dir);
    const plugin = photosPresentPlugin(dir);
    const id = plugin.resolveId('virtual:photos-present');
    expect(plugin.load(id)).toBe('export default [];');
    fs.writeFileSync(path.join(dir, 'b.webp'), 'x');
    fs.writeFileSync(path.join(dir, 'a.webp'), 'x');
    expect(plugin.load(id)).toBe('export default ["/photos/a.webp","/photos/b.webp"];');
    expect(listPhotos(path.join(dir, 'missing'))).toEqual([]);
  });

  it('serves a set list when given one, and nothing for other ids', () => {
    const plugin = photosPresentPlugin('/nowhere', { fixed: ['/photos/x.webp'] });
    expect(plugin.load(plugin.resolveId('virtual:photos-present'))).toBe('export default ["/photos/x.webp"];');
    expect(plugin.resolveId('other')).toBeNull();
    expect(plugin.load('other')).toBeNull();
  });
});
