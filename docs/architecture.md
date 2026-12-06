# Architecture

A static site. There is no server, no database and no API: the content is JSON files in the
repository, the site is built once and served by Vercel, and the only thing that writes content is
a local admin that exists only in the dev server and publishes by committing to `main` with git.

```
  you, locally                         GitHub                         Vercel
  ┌──────────────────────┐   commit   ┌──────────┐   deploy on push  ┌────────────────────┐
  │ npm run dev          │──────────▶ │  main    │ ────────────────▶ │ static files       │
  │  ├─ the site         │   push     │          │                   │ (Frontend/dist)    │
  │  └─ /admin  (dev only)│           │ ▲        │                   └────────────────────┘
  └──────────────────────┘            └─┼────────┘
                                        │ weekly commit of refreshed READMEs
                                   GitHub Action (readmes.yml)
```

Visitors only ever receive HTML, JavaScript, CSS and images from Vercel. Nothing they load talks to
GitHub or to any API (the CSP allows `connect-src 'self'` only).

## Repository layout

| Path | What it is |
|---|---|
| `Frontend/` | The whole product: the site, the content, the dev-only admin and the build scripts |
| `Frontend/src/content/` | The four content files (`projects.json`, `achievements.json`, `timeline.json`, `techStacks.json`) and the code that validates, sorts and describes them |
| `Frontend/src/generated/readmes/` | Cached project READMEs (generated, committed; see below) |
| `Frontend/src/ui/` | The public site: pages (`features/`), components, hooks, utils |
| `Frontend/src/admin/` and `Frontend/admin-server/` | The local admin: its UI, and the dev-server middleware behind it |
| `Frontend/scripts/` | Build steps and checks (`.mjs`, run by Node directly) |
| `.github/workflows/` | `ci.yml` (lint, test, build, audit) and `readmes.yml` (weekly README refresh) |
| `docs/` | This documentation |

## Content

Four JSON arrays, validated by zod `strictObject` schemas in `src/content/schema.ts` (an unknown key,
for example a typo, is an error, not silently dropped):

| File | Record |
|---|---|
| `projects.json` | `id`, `slug` (the page address, unique), `title`, optional `summary` (max 160), `description`, `techStack`, `tags`, `imageUrl`, `githubUrl`, optional `demoUrl`, and optional `featured`, `status`, `projectType`, `role`, `period`, `teamSize`, `problem`, `approach`, `architecture`, `highlights`, `stackDetails`, `metrics`, `challenges`, `learnings`, `screenshots`, `readme`, `sortOrder` |
| `achievements.json` | `id`, `title`, `date`, `overview`, `category`, optional `issuer`, `credentialUrl`, `credentialId`, `image`, `featured` |
| `timeline.json` | `id`, `title`, `date` (a label such as `2023 - 2027 (Expected)`), `description`, `type`, optional `remarks`, `startDate` |
| `techStacks.json` | `id`, `name`, `category`, `proficiency`, `description`, `iconName` |

Checks beyond the schema (`src/content/validate.ts`): ids are unique, project slugs are unique, and
every image path that starts with `/` (including screenshots and the architecture figure) exists in
`public/`. They run in three places: `npm run validate-content`, as `prebuild` before every build, and
inside the admin before it writes anything.

Derived, never stored: the order of the line (`src/content/line.ts`), the card summary (`summaryOf`: the
`summary`, else the description cut to 160 characters at a word), the "Now" marker on a timeline entry
(`isCurrentLabel`: the date label says present, expected or current), and each project's page title,
description and share image (`src/content/meta.ts`; a WebP or SVG cover is not used for sharing, the
site's default card is). A screenshot stored as `/project_images/<slug>/<n>.webp` has an `<n>-800.webp`
beside it, and the pages offer both (`src/content/images.ts`).

## The public site

- **One home page** (`/`), in the order of `src/config/sections.ts`: the hero, the line ("My
  journey", `#journey`), the toolkit ("My toolkit") and the terminus (the footer, with the contact details). The same list builds the top bar's links.
  All sections share one page width (`components/shell/page.ts`). The hero fills the window under
  the top bar (`--topbar-h`, measured by `TopBar`), with a "Ride my journey ↓" cue that pulses three
  times until the first scroll (hidden in windows under 600px tall; still for reduced motion).
- **Scrolling** (`ui/utils/smoothScroll.ts`): Lenis (its own chunk, loaded after the page) eases the
  wheel and trackpad on every page; one instance, its own rAF loop (`autoRaf`), destroyed on unmount
  and on hot reload. Not started on touch-only devices (a finger scrolls natively; no `syncTouch`) nor
  for reduced motion. Inner scrollers (the timeline, a case file's sheet, the toolkit's columns, the
  menu, the lightbox) carry `data-lenis-prevent` and scroll natively; at a scroller's end the page
  goes on (`useSectionSnap`, below). `lockScroll()` / `unlockScroll()` stop Lenis and set
  `html[data-scroll-locked]` (overflow hidden, the scrollbar's room kept) while the menu or a dialog
  is open. `jumpTo()` is an instant scroll Lenis does not ease away from (Back/Forward, deep links,
  `App.tsx`). Everything that reads the scroll (the reveal, the top bar, Back to the top) reads
  `window.scrollY` and the scroll event, which Lenis drives.
- **Hero ↔ journey glides** (`ui/utils/snap.ts`, `ui/utils/glide.ts`, `ui/hooks/useSectionSnap.ts`):
  the hero and the journey glide to one another; from the journey down, through the toolkit to the
  footer, the page scrolls continuously both ways. `decideSnap()` is a pure function of the page and
  the gesture (unit-tested rule by rule) and returns a place to glide to, "swallow", `{list}` (scroll
  the timeline: the keys only) or null. Down above the journey glides to it; up at the journey glides
  to the hero; going up across the journey's top stops there first. At the one-screen journey the
  wheel over the timeline scrolls it, and the scroll keys drive it from anywhere; at its end the page
  goes on. The hook feeds it wheel (capture phase, before Lenis; a gesture is fresh 220ms after the
  last event), touch (a 28px swipe) and PageUp/PageDown/arrows/Space (not in fields; Space on a button
  presses it); a touch that moves more sideways than up or down (a chip row) is left to the browser.
  The glide is 600ms ease-in-out: Lenis's `scrollTo` (locked) when Lenis runs, else
  requestAnimationFrame; input is ignored meanwhile and the rest of the gesture swallowed after it;
  reduced motion jumps. The top bar's links, the hero's buttons and Back to the top use the same glide
  (`scrollToSection`); "Contact me" goes to the very end.
- **The line**, headed "My journey" (`components/line/`): drawn from `buildLine()` (`src/content/line.ts`) and nothing
  else. Rows are an ordered list of links; the rails are CSS boxes (lines 4px; lanes 28px apart with
  curves of radius 14 from `md`, 14px and 9 below it so six or more lanes fit on a 360px screen; the
  cards 48px from the rail, 24px on phones) and are aria-hidden.
  The filters live in the URL (`?show=projects,hackathons&skill=LangGraph&view=all`, see
  `line/query.ts`): each change is a history entry that keeps the scroll position (router state
  `keepScroll`), so a filtered line can be shared and Back undoes a filter. Motion (index.css, "The
  line in motion"; none at all for reduced motion, and nothing hidden from find-in-page or screen
  readers): only the card bodies move. As a row comes into view its card fades up, 40ms apart when
  several arrive (at most 14 steps); a new line (a filter, Highlights/Everything) comes in the same
  way, from the top of the list. The rail is never animated, so the main line is always drawn to the
  last row. Hovering or focusing a card
  lifts it (card background, hairline border, a 3px accent bar, a soft shadow; it slides 6px right and
  its stop grows, except for reduced motion). Transforms and opacity only. Layout: in windows at
  least 768px wide and 640px tall (`PINNED` in `line/query.ts`, the `pin` variant in `index.css`) the
  section is one window tall under the sticky top bar, its header stays put and only the timeline
  scrolls (a focusable "Timeline" region, with fades at both ends and overscroll contained; the
  page carries on from either end); elsewhere the page scrolls and the header is a compact bar that
  sticks under the top bar while the line is on screen. Chip counts follow the skill filter. "Now" is `site.asOf`
  (`src/config/now.ts`), the same for every visitor whatever their clock says. The home page draws
  the line from a build-time copy of the content with only the fields the line reads
  (`src/content/lineIndex.ts`, served as `virtual:line-index` by `scripts/line-index.mjs`).
- **Where entries open** (`src/content/routes.ts`): projects `/projects/:slug`, companies
  `/work/:company`, their case files `/work/:company/:file`, everything else `/file/:slug`.
- **Case files** (`src/content/files.ts`, `components/casefile/`, `features/CaseFilePage.tsx`): every
  one of those paths is a folder of sheets built from the content alone. Major projects get Cover,
  Stack, Brief, README and Evidence; learning projects Cover, Stack, Evidence; companies Cover and
  Files; a company's case files Cover, Stack, Learned; everything else Cover and Brief. The open sheet
  is in the URL (`?sheet=stack`, a tab replaces the history entry); the tabs follow the WAI-ARIA tabs
  pattern. "Back to my journey" (in the top bar) returns to the filters the visitor came with (router
  state `lineSearch`, carried from file to file) at the entry's row (`#journey-project-socra`; old
  `#line…` anchors still land, `currentAnchor` in `routes.ts`); the last sheet
  links to the next file of the same kind in the order of the line. The paper keeps its light colours
  in dark mode; the folder follows the theme. A demo video is a click-to-load facade: nothing is
  requested from YouTube until Play, then the youtube-nocookie player (the only `frame-src` the CSP
  allows). The file fills the window under the top bar and the page does not scroll (windows at least
  520px tall): the tabs, the sheet header and the previous/next footer stay put and only the sheet's
  content scrolls, in a focusable "Sheet content" region that starts at the top of each sheet.
  Changing sheets turns the page (`casefile/flip.ts`: a copy of the old sheet turns over the left
  binding onto the new one, or the new one turns back in; Web Animations, transforms only; a 150ms
  crossfade for reduced motion).
- **My toolkit** (`components/toolkit/`): the skills of `techStacks.json`, grouped as in the content,
  each with the number of stops that use it: the length of `skillResults()` (`line.ts`), where a
  company counts as each of its case files that uses the skill. Tapping one opens the split view: the
  groups move into a 300px column (FLIP) and the results slide in (`Results.tsx`): "N stops where I
  used X", Highlights/Everything, and the journey's category chips (counts for this skill, 0 disabled,
  several at once), which combine independently; blocks newest first that open their case files. The
  same skill, "✕ Close" or Escape go back, focus on the skill; below 768px the skills are one sticky
  row of chips. The view is not in the URL; the journey's `&skill=` still works on its own. "Also
  familiar" is plain text.
- **The terminus** (`components/terminus/`, the page's footer), revealed from behind the page: `<main>`
  is above it and the footer is held at the bottom of the window,
  one window tall under the top bar, while the photo keeps at least 70px above the panel (measured on
  load and resize, `data-pin`); otherwise it scrolls as usual. The colophon line (who built it, the
  stack and the build month; no links, and not on phones), then the photo card (`public/photos/terminus.webp`, a placeholder for now) with a panel in the
  opposite contrast to the theme: the headline, Email me and the résumé, "What I work on", and tiles
  for email (with Copy), LinkedIn and GitHub, then the location (all from `site.ts`).
  The rising horizon (`ui/hooks/useTerminusReveal.ts`, the maths in `ui/utils/reveal.ts`, unit-tested):
  `<main>`'s bottom edge is a dome cut by a `clip-path: path()` (96px deep, 56px under 600px wide)
  that flattens as the footer is uncovered (ease-out cubic), plus a small spring from the scroll
  speed; a fixed SVG (`terminus/Horizon.tsx`, above `<main>`, under the top bar) traces it with a
  glowing gradient line that fades out by about half way; the photo card rises 28px and grows from
  95.5% as a black dim over it clears. Frames come from scroll, resize and a ResizeObserver on `<main>`
  (its height is in the clip), styles are written straight to the elements and only when they change.
  Reduced motion: a fixed half-depth edge, the glow, no transform, no dim, no spring. The toolkit
  ends with 128px of room so the dome never covers its content.
- **Chip rows on phones** (the journey's filters, the toolkit's skills and its filters; `.chip-row`
  in index.css, `ui/hooks/useEdgeFade.ts`): one row that a finger swipes sideways with the browser's
  momentum, no scrollbar, a 40px fade at the side that has more (`data-more`), overscroll contained
  (no Back gesture). A chip that takes keyboard focus is brought fully into view.
- **Back to the top** (`components/shell/BackToTop.tsx`, home page only): a round 48px button, ink on
  the light theme and paper on the dark (as Email me), 24px from the window's bottom-right corner
  (16px plus the safe area below `md`). Hidden on the hero; past it, it fades in and slides up 12px
  in 200ms (a fade only with less motion). A click glides to the top with the site's glide
  (`scrollToSection("top")`, through Lenis, so the journey's own scroll is left alone) and puts focus
  on the hero's heading. Over the footer, where content rests under it, it rises just enough to
  leave 8px around every link, button, tile and line of text that is uncovered (`ui/utils/clearance.ts`,
  unit-tested; `--lift`, measured each frame on scroll and resize); elsewhere the page scrolls under
  it. Hidden while the phone menu is open (`html[data-menu-open]`, set by the top bar), under a case
  file or an open dialog, and in print; it sits under the top bar (z-index 40 to 50).
- **404** (`components/NotFound.tsx`): "Off the line.", with the way back to the journey. Unknown
  paths, case files included, answer with a 404 status (`dist/404.html`).
- **Top bar** (`components/shell/TopBar.tsx`): a skip link, the logo (`Logo.tsx`, the SKJ monogram in
  three theme colours; `public/S.svg` is the same drawing as the favicon) with the name, the section
  links, the résumé and the theme toggle. On the home page it sticks to the top of the window (the
  glides stop under it); on a case file it is part of the page. Below `md` the links fold into a menu
  (below `lg` on a case file, whose back links sit after the logo), behind a hamburger button (round,
  44px, like the theme toggle; its three lines turn into an X while the menu is open, at once with
  less motion; named "Open menu" / "Close menu"). The menu opens over the page (it
  pushes nothing down): a panel under the bar that fades in and slides 8px in 200ms (a fade only
  with less motion), over a layer that blurs (10px) and dims the rest of the page, a plain tint where
  backdrop-filter is missing; the bar stays sharp. Focus goes to its first link and stays in the menu
  (its links and the button) until it closes, then returns to the button (without scrolling: the bar
  is sticky). Escape, the button, a click on the blurred page or a link close it; a link then glides
  to its section. The page holds still meanwhile (`lockScroll`), and Back to the top hides.
  A link click glides, writes `#section` to the URL without a history entry, and focuses the
  section's heading.
- **Theme** (`src/ui/theme/`): the colours are CSS variables from `palettes.ts` (three families, one
  active), written into `index.html` at build time and mapped to Tailwind colours in `index.css`.
  Light or dark follows the system until someone picks one; the choice is kept in localStorage. An
  inline script in `index.html` sets the theme before the first paint; the CSP allows it by its hash,
  and the build fails if the hash is out of date (`scripts/csp.mjs`).
- **Fonts**: Archivo (variable, with a width axis) and JetBrains Mono, self-hosted Latin subsets (with
  the arrows the content uses) made by `scripts/subset-fonts.sh` from the Google Fonts repository at a
  pinned commit, preloaded, with metric-matched local fallbacks.
- **Old URLs**: `/about`, `/projects`, `/info`, `/status` and `/contact` redirect (308) to the matching
  place on the home page (`vercel.json`; `App.tsx` repeats them for the dev server).
- **Scroll**: `ScrollToTop` (in `App.tsx`) scrolls to a `#fragment`, restores the position on
  Back/Forward (kept in `sessionStorage`), stays put for a navigation with `keepScroll` state (the
  line's filters), and otherwise starts at the top.
- **Motion**: the home page and the case files use CSS transitions only, so framer-motion stays out
  of the site. The admin loads it in its own chunk: components use the small `m` element inside
  `MotionProvider` (`<LazyMotion>` and `<MotionConfig reducedMotion="user">`).
  `index.css` turns transitions off for people who ask for less motion.
- **Code splitting**: the case files are a lazily loaded chunk with the full content; their static
  HTML preloads it (`postbuild.mjs`), so landing on one directly does not wait for the main bundle
  first. Each cached README is a chunk of its own, loaded by the file that shows it.
- **Head tags** come from `src/content/meta.ts`, used by the build (static HTML) and by `usePageMeta`
  (when you move around inside the page), so the two cannot drift. Every route has its own share
  card (`shareImage(path)`: `/og/home.png`, `/og/projects/socra.png`, ...). The home page carries
  schema.org JSON-LD for the Person (job title, profiles, college; from `site.ts`); a project page
  `SoftwareSourceCode` with its repository, or `CreativeWork` when the code is not public.

## The build

`npm run build` runs, in order:

1. `prebuild`: `validate-content` (fails on any content problem), then `og-images`: the share cards,
   one 1200x630 PNG per route, laid out by satori and drawn by resvg with static instances of the
   site's fonts (`scripts/og/fonts/`), into `public/og/` (not committed). No browser code.
2. `tsc -b && vite build`: type-check, then bundle. A small Vite plugin records which source files
   went into each chunk (`Frontend/.build/chunk-modules.json`, not deployed).
3. `postbuild` (`scripts/postbuild.mjs`):
   - `robots.txt` and `sitemap.xml` (the home page plus one URL per case file);
   - a check that every route has its share card;
   - one static HTML file per route (`dist/projects/<slug>/index.html`, `dist/work/...`,
     `dist/file/...`) with that route's title, description, canonical URL, share image and JSON-LD,
     plus `dist/404.html` (`noindex`);
   - the bundle budget (`check-bundle-size.mjs`);
   - the admin leak check (`check-no-admin.mjs`).

Any failing step fails the build, so a broken page never deploys. CI then runs the accessibility
tests (`e2e/`, Playwright with axe) against the built site: the home page (Highlights and
Everything), a Major and a Learning project, a work case file, a `/file` page and the 404, in both
themes at desktop and phone sizes, with zero serious or critical violations.

## Project READMEs

A major project's case file can show its GitHub README. It is never fetched in the browser:

1. `npm run readmes` (or the weekly `readmes.yml` workflow) reads each project's README from the GitHub
   API, renders it to sanitised HTML (`src/content/readme/render.ts`) and writes
   `src/generated/readmes/<slug>.json`. Unchanged READMEs cost nothing (ETag) and touch no file.
2. Those files are committed. The Vercel build only **reads** them, so GitHub being down cannot break a
   deploy: the last committed copy keeps serving.
3. The README sheet (`components/casefile/Readme.tsx`) loads one small chunk per project
   (`import.meta.glob`, lazy) and shows it on the paper, only when it has at least 200 characters of
   text; otherwise it says the README isn't published yet, with the repository link if there is one.

Which README a project uses is set by its `readme` field: unset (use the repository in `githubUrl`),
`false` (none), or `{ repo, path, ref }`. Details: [decisions/0002](decisions/0002-readmes-at-build-time.md).

## The local admin

An editor for the four content files that only exists while `npm run dev` is running.

- **Not in production by construction.** The admin API is a Vite plugin with `apply: 'serve'`, and its
  route is only added under `import.meta.env.DEV`. `check-no-admin.mjs` scans `dist/` after every
  build for any trace of it and fails the build if one is found.
- **Guarded.** Every request must come from a loopback address, with a localhost `Host`, a same-origin
  `Origin` (when sent) and an `X-Admin-Request` header, which a web page on another site cannot add.
- **Publishing is a git commit.** For one create, update or delete of one record it: checks you are on
  `main`, with nothing in progress and neither behind nor ahead of `origin/main`; checks the content file
  has no uncommitted edits; validates the whole file; shows you the diff and a
  commit message; writes the file; commits **only** that file and the new or changed images the record
  points at; pushes. If any step fails it undoes its own work. One publish runs at a time.
- **Undo** reverts the last admin commit (when nothing touched those files since) with another commit.
- **After a push** it watches the Vercel deployment through `gh` (commit status or check runs).
- **Other actions**: upload an image (to `public/project_images/` or `public/achievement_images/`, 1 MB,
  PNG/JPEG/WebP by content), pull `main`, and start the README refresh workflow.

| Endpoint (`/__admin/api/…`) | Does |
|---|---|
| `GET content/:name` | reads a content file |
| `POST content/:name/preview` | validates a change and returns the diff, no write |
| `POST content/:name/publish` | the publish described above |
| `POST upload-image` | saves an image |
| `GET status`, `POST pull`, `POST undo-last` | git state, fast-forward pull, undo |
| `POST refresh-readmes` | `gh workflow run readmes.yml` |

Why it is built this way: [decisions/0001](decisions/0001-content-in-git-published-by-a-local-admin.md).

## Frontend module map

```
src/
  App.tsx, main.tsx        routes, scroll handling
  config/                  site.ts (contact details, the home page's words), now.ts (asOf, Now), sections.ts, pages.json
  content/                 schema, validate, derive, slug, meta, enums, line, lineIndex, routes,
                           files (the case files); readme/ (render, source, cache)
  generated/readmes/       cached READMEs
  ui/features/             Home, CaseFilePage
  ui/components/           shell/ (top bar), hero/, line/, toolkit/, terminus/, casefile/ (folder,
                           sheets, README, prints, video facade), ImageLightbox, NotFound
  ui/hooks/                useReadme, usePageMeta, useMediaQuery, ...
  admin/                   dev-only admin UI (tables, tabbed project editor, publish dialog)
admin-server/              dev-only admin API (publish, git, upload, deploy watch, guard)
scripts/                   postbuild, route-pages, seo-files, check-bundle-size, check-no-admin,
                           validate-content, readmes, preview-prod, vercel-emulator, line-index,
                           og-images (share cards)
e2e/                       accessibility tests (Playwright + axe), run in CI
```
