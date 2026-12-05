// Vite plugin: serves "virtual:line-index", the home page's small copy of the content
// (src/content/lineIndex.ts), built from the JSON files when the bundle is made. The dev server
// rebuilds it when one of the files changes.
import fs from 'node:fs';
import path from 'node:path';
import { toLineIndex } from '../src/content/lineIndex.ts';

export const LINE_INDEX_ID = 'virtual:line-index';
const RESOLVED = `\0${LINE_INDEX_ID}`;
const FILES = ['projects', 'work', 'timeline', 'achievements', 'techStacks'];

export const readLineIndex = (contentDir) =>
  toLineIndex(Object.fromEntries(FILES.map((name) => [name, JSON.parse(fs.readFileSync(path.join(contentDir, `${name}.json`), 'utf8'))])));

/** @returns {import('vite').Plugin} */
export const lineIndexPlugin = (contentDir = path.resolve(import.meta.dirname, '../src/content')) => ({
  name: 'line-index',
  resolveId: (id) => (id === LINE_INDEX_ID ? RESOLVED : null),
  load(id) {
    if (id !== RESOLVED) return null;
    for (const name of FILES) this.addWatchFile(path.join(contentDir, `${name}.json`));
    return `export default ${JSON.stringify(readLineIndex(contentDir))};`;
  },
  handleHotUpdate({ file, server }) {
    if (!FILES.some((name) => file === path.join(contentDir, `${name}.json`))) return;
    const mod = server.moduleGraph.getModuleById(RESOLVED);
    if (mod) server.moduleGraph.invalidateModule(mod);
  },
});
