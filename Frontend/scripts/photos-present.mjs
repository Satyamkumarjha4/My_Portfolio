// Vite plugin: serves "virtual:photos-present", the files in public/photos/ (a photo listed in
// site.json is shown only when its file is there). The build reads the folder once; the dev server
// reads it again when a file is added or removed there (a photo uploaded in the admin), so the next
// page load has it. `fixed` serves a set list instead (the unit tests: none).
import fs from 'node:fs';
import path from 'node:path';

export const PHOTOS_PRESENT_ID = 'virtual:photos-present';
const RESOLVED = `\0${PHOTOS_PRESENT_ID}`;

export const listPhotos = (photosDir) => (fs.existsSync(photosDir) ? fs.readdirSync(photosDir).sort().map((f) => `/photos/${f}`) : []);

/** @returns {import('vite').Plugin} */
export const photosPresentPlugin = (photosDir = path.resolve(import.meta.dirname, '../public/photos'), { fixed } = {}) => ({
  name: 'photos-present',
  resolveId: (id) => (id === PHOTOS_PRESENT_ID ? RESOLVED : null),
  load: (id) => (id === RESOLVED ? `export default ${JSON.stringify(fixed ?? listPhotos(photosDir))};` : null),
  configureServer(server) {
    const changed = (file) => {
      if (path.dirname(file) !== photosDir) return;
      const mod = server.moduleGraph.getModuleById(RESOLVED);
      if (mod) server.moduleGraph.invalidateModule(mod);
    };
    server.watcher.add(photosDir);
    server.watcher.on('add', changed);
    server.watcher.on('unlink', changed);
  },
});
