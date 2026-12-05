# Development

## Requirements

- **Node 22.18 or newer** (`engines` in `Frontend/package.json`). The build scripts and the admin server
  import `.ts` files directly, which Node can do from 22.18.
- git, and for the admin's deploy watching and README refresh the GitHub CLI: `gh auth login`.

## Everyday commands (run in `Frontend/`)

```bash
npm install
npm run dev                # the site at http://localhost:5173, the admin at /admin
npm run lint
npm test                   # vitest (jsdom for the UI, node for the scripts and the admin server)
npm run build              # validate content, type-check, bundle, static HTML, budget, admin leak check
npm run preview:prod       # build, then serve dist/ like Vercel does (see local-testing.md)
npm run validate-content   # only the content check (also runs before every build)
npm run readmes            # refresh src/generated/readmes/ from GitHub (see below)
npm run photos             # convert public/photos/src/* to WebP, metadata stripped (see below)
```

Optional environment (`Frontend/.env`, see `.env.example`): `VITE_SITE_URL`, the public URL used for
canonical links, share tags, the sitemap and `robots.txt`. Without it the default in
`scripts/site-url.mjs` is used. Nothing else is configured by environment variables.

## Editing content

Use the admin (below), or edit the JSON by hand and run `npm run validate-content`. Either way a change
goes live by being committed and pushed to `main`; Vercel redeploys on every push.

### The admin

1. `npm run dev`, then open <http://localhost:5173/admin>.
2. Pick a table (Projects, Achievements, Timeline, Tech stack), then add, update or delete a row. The
   project editor has tabs: **Card** (the title, slug, summary, links, cover image), **Case study** (role,
   period, problem, approach, features, metrics, challenges, learnings), **Media** (screenshots),
   **README** (which GitHub README to show, and the state of the cached copy) and **Preview** (the real
   project page, from the form as it is now).
3. **Create / Update** (or **Delete**) opens a confirmation: the exact field-by-field change, validation problems if any, and a
   commit message you can edit.
4. **Commit & push** writes the file, commits it (with only the images that record needs) and pushes to `main`.
   The dialog then follows the Vercel deployment. **Undo last publish** reverts the last admin commit.

The admin refuses to commit unless: you are on `main`; no merge or rebase is in progress; your branch is
not behind or ahead of `origin/main`; the content file has no uncommitted edits; and the file did not
change since you opened the page. The usual fix is "pull first" (there is a Pull button) or committing
your own edits.

Notes:
- **Slugs** become page addresses (`/projects/<slug>`). A new project's slug is made from its title; an
  existing slug is locked until you unlock it, because changing it breaks links already shared.
- **Images** are uploaded to `public/project_images/` (or `public/achievement_images/` for achievement
  thumbnails): PNG, JPEG or WebP, up to 1 MB. They are committed together with the record that uses them.
- Blank optional fields are removed, not saved as empty values.

### Trying the admin without touching your real repository

The admin works on a git checkout, which `ADMIN_REPO_ROOT` can point somewhere else:

```bash
git clone --no-hardlinks . /tmp/portfolio-scratch        # from the repository root
cd Frontend
ADMIN_REPO_ROOT=/tmp/portfolio-scratch npm run dev
```

Edits, uploads and "publishes" then happen in the scratch clone (its `origin` is your real remote, so
create a bare repository and point the clone at it if you want to try pushing too).

## READMEs

Project pages can show their GitHub README. The READMEs are fetched and cleaned at build time and
committed:

```bash
GITHUB_TOKEN=$(gh auth token) npm run readmes     # the token is optional; it only raises the rate limit
npm run readmes -- --force                        # ignore ETags and re-render everything
```

It rewrites `src/generated/readmes/<slug>.json`, only where something changed, and never fails because
GitHub is unreachable (it keeps the old copy and prints a warning). The weekly workflow
`.github/workflows/readmes.yml` does the same and commits the result to `main`; run it by hand with
`gh workflow run readmes.yml`, or from the admin's README tab (**Refresh READMEs**). After the workflow
commits, pull `main` before publishing from the admin again.

## Share cards

Every route has its own 1200 x 630 share card, made before each build (`npm run og-images`, also part of
`prebuild`) into `public/og/` (ignored by git). `scripts/og-images.mjs` lays the cards out with satori
and draws them with resvg, using static instances of the site's fonts in `scripts/og/fonts/`. The build
fails if a route has no card.

## Photos

`scripts/photos.mjs` (`npm run photos`) converts the originals in `public/photos/src/` (ignored by git,
removed from `dist/` by postbuild) into WebP in `public/photos/`, two widths each (2400/1200 for
`terminus`, 800/400 for `satyam-1..3`), quality 80, with every bit of metadata dropped (sharp keeps
none unless asked; the EXIF rotation is applied first). `node scripts/photos.mjs --placeholder` remakes
the terminus placeholder. The site shows a photo only if its file exists at build time
(`__PHOTOS_PRESENT__` in `vite.config.ts`).

## Browser tests

`e2e/` holds Playwright tests on the built site (served like Vercel by `scripts/preview-prod.mjs`), at a
desktop and a phone size: `a11y.spec.ts` runs axe on every kind of page in both themes;
`interaction.spec.ts` checks the main line is drawn to the last stop, the hero's cue and its snap to
"My journey", the lane spacing, the toolkit's split view, the footer reveal and "Copy email". After
`npm run build`, run `npx playwright test` (CI installs Chromium; locally `PW_CHANNEL=chrome npx playwright
test` uses the installed Chrome).

## Conventions worth knowing

- Files under `src/content/` that the build scripts import (`schema.ts`, `validate.ts`, `meta.ts`,
  `slug.ts`, `derive.ts`, `readme/render.ts`, `readme/source.ts`) are **erasable TypeScript**
  (no enums, no parameter properties) and import each other with `.ts` extensions, because Node runs them
  without a compiler.
- `src/content/readme/render.ts` must never be imported by code under `src/ui`: it would put the markdown
  and sanitising libraries in the browser bundle. A test and the bundle budget both guard this.
- Public code never imports from `src/admin` or `admin-server`; the admin imports public code (for its
  live preview), never the other way round.
