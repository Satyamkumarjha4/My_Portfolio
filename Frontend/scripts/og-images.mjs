// The share cards (og:image, twitter:image): one 1200x630 PNG per route, made before every build
// (npm prebuild) into public/og/, mirroring the route's path (src/content/meta.ts shareImage):
//   /                    -> public/og/home.png
//   /projects/socra      -> public/og/projects/socra.png
//   /work/astro/gateway  -> public/og/work/astro/gateway.png
// Nothing of this reaches the browser's JavaScript: satori lays the card out (to SVG, with the
// site's own fonts as static instances in scripts/og/fonts/) and resvg draws it.
//
//   node scripts/og-images.mjs          writes every card
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { shareImage, OG_IMAGE_SIZE } from '../src/content/meta.ts';
import { buildFiles, STAMP } from '../src/content/files.ts';
import { truncateAtWord } from '../src/content/derive.ts';
import { site } from '../src/config/site.ts';
import { ACTIVE_PALETTE, filePalette, PALETTES } from '../src/ui/theme/palettes.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { width: W, height: H } = OG_IMAGE_SIZE;

const font = (file) => fs.readFileSync(path.join(root, 'scripts/og/fonts', file));
const FONTS = [
  { name: 'Archivo', data: font('archivo-500.ttf'), weight: 500, style: 'normal' },
  { name: 'Archivo Display', data: font('archivo-800-118.ttf'), weight: 800, style: 'normal' },
  { name: 'Archivo Wide', data: font('archivo-800-125.ttf'), weight: 800, style: 'normal' },
  { name: 'JetBrains Mono', data: font('jetbrains-mono-500.ttf'), weight: 500, style: 'normal' },
];

// The light theme of the palette in use, and the case-file colours (as on the site).
const c = PALETTES[ACTIVE_PALETTE].light;
const FILE = filePalette(PALETTES[ACTIVE_PALETTE], false);

// A tiny element builder for satori (it takes React-like objects; no JSX in a build script).
const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((x) => x !== null && x !== false) } });
const img = (src, style) => ({ type: 'img', props: { src, style, width: style.width, height: style.height } });
const svg = (body, w, h_) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h_}" width="${w}" height="${h_}">${body}</svg>`).toString('base64')}`;

// The four lines of the line running into the terminus ring (as on the home page's terminus).
const MOTIF_H = 170;
const motif = (w) =>
  svg(
    `<g fill="none" stroke-width="10" stroke-linecap="round">
      <path d="M-20 20 H${w - 260} Q${w - 200} 20 ${w - 200} 80 V96" stroke="${c.edu}"/>
      <path d="M-20 60 H${w - 320} Q${w - 270} 60 ${w - 270} 100 V102 Q${w - 270} 108 ${w - 258} 108 H${w - 200}" stroke="${c.work}"/>
      <path d="M-20 100 H${w - 400} Q${w - 350} 100 ${w - 320} 106 L${w - 214} 108" stroke="${c.proj}"/>
      <path d="M-20 145 H${w - 440} Q${w - 380} 145 ${w - 320} 122 L${w - 212} 108" stroke="${c.main}"/>
      <circle cx="${w - 160}" cy="108" r="40" fill="${c.bg}" stroke="${c.main}" stroke-width="12"/>
    </g>`,
    w,
    MOTIF_H,
  );

export const homeCard = () =>
  h(
    'div',
    { width: W, height: H, flexDirection: 'column', background: c.bg, color: c.ink, fontFamily: 'Archivo', position: 'relative' },
    h(
      'div',
      { flexDirection: 'column', padding: '64px 80px 0' },
      h(
        'div',
        { alignItems: 'center', gap: 14, fontFamily: 'JetBrains Mono', fontSize: 22, color: c.muted },
        h('div', { width: 18, height: 18, borderRadius: '50%', border: `5px solid ${c.work}`, background: c.bg }),
        site.statusLine,
      ),
      h('div', { marginTop: 22, fontFamily: 'Archivo Wide', fontSize: 104, lineHeight: 0.95, letterSpacing: -2, flexDirection: 'column' }, ...site.name.split(' ').reduce((lines, word, i) => (i === 0 ? [[word]] : (lines.length === 1 ? [...lines, [word]] : [lines[0], [...lines[1], word]])), []).map((words) => h('div', {}, words.join(' ')))),
      h('div', { marginTop: 24, fontSize: 28, lineHeight: 1.3, maxWidth: 820 }, `${site.shortTitle}. ${site.roleLine}`),
    ),
    img(motif(W), { position: 'absolute', left: 0, bottom: 24, width: W, height: MOTIF_H }),
  );

// A case file: the folder with its tab (code and title), and the top sheet with its margin line,
// punch holes and the status stamp.
export const fileCard = (file) => {
  const title = file.title;
  const size = title.length > 48 ? 48 : title.length > 34 ? 56 : title.length > 22 ? 68 : 84;
  const long = title.length > 34;
  return h(
    'div',
    { width: W, height: H, background: c.bg, fontFamily: 'Archivo', color: FILE.ink },
    h(
    'div',
    { position: 'absolute', left: 44, top: 34, right: 44, bottom: 40, flexDirection: 'column' },
    // The folder's tab.
    h(
      'div',
      { alignSelf: 'flex-start', background: FILE.folder, border: `2px solid ${FILE.folderEdge}`, borderBottom: 'none', borderRadius: '16px 16px 0 0', padding: '14px 26px 12px', fontFamily: 'JetBrains Mono', fontSize: 22, letterSpacing: 2, textTransform: 'uppercase', maxWidth: 900 },
      truncateAtWord(`${file.code} · ${title}`, 60),
    ),
    h(
      'div',
      { flex: 1, background: FILE.folder, border: `2px solid ${FILE.folderEdge}`, borderRadius: '0 16px 16px 16px', padding: '26px 30px 30px' },
      h(
        'div',
        { flex: 1, position: 'relative', flexDirection: 'column', background: FILE.paper, border: `2px solid ${FILE.paperEdge}`, borderRadius: 4, padding: '34px 56px 34px 112px' },
        // The margin line and the punch holes.
        h('div', { position: 'absolute', left: 82, top: 0, bottom: 0, width: 2, background: FILE.margin }),
        ...[70, 190, 310].map((top) => h('div', { position: 'absolute', left: 30, top, width: 26, height: 26, borderRadius: '50%', background: FILE.folder, border: `2px solid ${FILE.paperEdge}` })),
        h(
          'div',
          { justifyContent: 'space-between', fontFamily: 'JetBrains Mono', fontSize: 20, color: FILE.muted },
          h('div', {}, `FILE NO. ${file.code}`),
          h('div', {}, site.name.toUpperCase()),
        ),
        h('div', { marginTop: 30, fontFamily: 'Archivo Display', fontSize: size, lineHeight: 1.02, letterSpacing: -1 }, title),
        // Clear of the stamp in the corner.
        h('div', { marginTop: 20, fontSize: long ? 24 : 28, lineHeight: 1.35, color: FILE.muted, maxWidth: long ? 600 : 700 }, truncateAtWord(file.tagline, long ? 110 : 150)),
        // The stamp.
        h(
          'div',
          { position: 'absolute', right: 48, bottom: 40, transform: 'rotate(-7deg)', border: `5px solid ${FILE.stamp}`, borderRadius: 8, padding: '10px 20px', color: FILE.stamp, fontFamily: 'JetBrains Mono', fontSize: 26, letterSpacing: 3 },
          STAMP[file.status],
        ),
      ),
    ),
    ),
  );
};

export const renderCard = async (element) => {
  const svgText = await satori(element, { width: W, height: H, fonts: FONTS });
  return new Resvg(svgText, { fitTo: { mode: 'width', value: W }, font: { loadSystemFonts: false } }).render().asPng();
};

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));

// Every route's card: the home page and every case file (the same list the build writes pages for).
export const cardsToMake = () => {
  const files = buildFiles({
    projects: readJson('src/content/projects.json'),
    work: readJson('src/content/work.json'),
    timeline: readJson('src/content/timeline.json'),
    achievements: readJson('src/content/achievements.json'),
    site: { asOf: site.asOf, now: site.now, statusLine: site.statusLine },
  });
  return [{ path: '/', element: homeCard() }, ...files.map((f) => ({ path: f.path, element: fileCard(f) }))];
};

export const writeShareImages = async (outDir = path.join(root, 'public')) => {
  fs.rmSync(path.join(outDir, 'og'), { recursive: true, force: true });
  const cards = cardsToMake();
  for (const card of cards) {
    const file = path.join(outDir, shareImage(card.path));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await renderCard(card.element));
  }
  return cards.length;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const started = Date.now();
  const count = await writeShareImages();
  console.log(`[og-images] wrote ${count} share cards to public/og/ in ${((Date.now() - started) / 1000).toFixed(1)}s`);
}
