# Portfolio

[![CI](https://github.com/Satyamkumarjha4/My_Portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Satyamkumarjha4/My_Portfolio/actions/workflows/ci.yml)

The portfolio of Satyam Kumar Jha, v3 ("the transit map"): a static site deployed on Vercel. The home
page is a hero, "My journey" (a transit-map timeline of education, work, projects, hackathons and
certificates, each stop opening a case file), "My toolkit" (skills, each tied to the stops that used it)
and a footer the page lifts away from. All the content is JSON in this repository, edited through a
local-only admin that publishes with git.

- **Stack:** React 19, TypeScript, Vite 6, Tailwind 4, zod (content schemas), Lenis (smooth wheel
  scrolling on desktop), Vitest and Playwright (with axe). Node 22.18 or newer.
- `Frontend/` the site, its content, the local admin and the build scripts
- `docs/` how it works: [architecture](docs/architecture.md), [development](docs/development.md), [deployment](docs/deployment.md), [security](docs/security.md), [testing](docs/testing.md), [performance](docs/performance.md); v3 notes: [scrolling](docs/v3/scroll.md), [footer reveal](docs/v3/footer-reveal.md), [testing v3](docs/v3/testing.md); [CHANGELOG](CHANGELOG.md)

## Running it

```bash
cd Frontend
npm install           # Node 22.18 or newer
npm run dev           # the site at http://localhost:5173, the admin at /admin
npm run lint && npm test && npm run build
npm run preview:prod  # the production build, served the way Vercel serves it
npx playwright test   # end to end: desktop, mobile (axe included) and the admin; build first
npm run photos        # remake public/photos/ from the originals in photos/src/ (not in git)
npm run icons         # remake the favicon set from public/S.svg
npm run readmes       # refresh the cached project READMEs
```

## Editing content

Everything the site shows is edited in the local admin, which exists only while the dev server runs
(it is never built or deployed, and it answers requests from this machine only: there is no login).

1. `gh auth login` once (the admin uses the GitHub CLI to follow the deployment and to refresh READMEs).
2. `cd Frontend && npm run dev`, then open <http://localhost:5173/admin>.
3. **Every field of the site** (the dashboard's lower half) edits, field by field:
   - **Home page** (`src/content/site.json`): the hero's status line, headline, intro and photos; "Now";
     the journey's intro; the terminus (label, headline, intro line, "What I work on", its photo); the
     email, LinkedIn, GitHub and location; the résumé; the colophon.
   - **Journey**: the timeline, work and its case files, projects (every case-file field and picture),
     achievements; dates, highlights, taglines, facts, links, and the skills that tie each stop to the toolkit.
   - **Toolkit**: skills, their groups and order.

   The forms come from the same zod schemas the build checks the content with, so a field shows its
   problem as you type and **Publish** stays off until it is fixed. **View on the site** opens the
   record's page in the dev server, which shows a published change at once. The tables in the upper
   half are the older quick view of projects, the timeline, the toolkit and achievements.
4. Confirm the change in the dialog (it shows exactly what changes and lets you edit the commit
   message) with **Commit & push**.
5. The admin commits that one content file (plus the pictures it needs, or the ones it stops using) and
   pushes to `main`. Vercel redeploys on every push, usually within a minute, and the dialog follows it.

It will not publish if you are not on `main`, are behind or ahead of `origin/main`, or have uncommitted
edits to that content file: use its **Pull** button, or commit your own work first. **Undo last publish**
reverts the last admin commit. Uploads and publishes are rate limited.

**Photos.** An uploaded photo is turned upright, cut and resized to the sizes the page asks for (the
hero's 15:16 at 1200 and 600 wide, the terminus's 1920 and 960, a case file's 1600 and 800), written
as WebP, and stripped of all metadata (EXIF and its GPS position, XMP, IPTC, ICC) on the server. The
original is only held in memory: it is never written to `public/`, so it can never be served. Up to
15 MB; alt text is required; photos can be reordered and removed (a removed photo's files are deleted
in the same commit). The hand-cropped originals of the current photos stay out of git (`photos/src/`).

**Résumé.** Either a link, or a PDF uploaded in the admin: its document information (author, creator,
producer, title, dates) and XMP metadata are removed, its text is checked by the content guard, it is
capped at 3 MB and 10 pages, and it is served at `/resume.pdf`, so the "Download résumé" link never changes.

**The content guard.** Every save, and every build, refuses a fixed list of names and terms that must
never be published, and anything that looks like a phone number; there is no phone field anywhere.

To try the admin without touching your real checkout, point it at a scratch clone:
`ADMIN_REPO_ROOT=/path/to/clone npm run dev` (see [docs/development.md](docs/development.md)), or run
the admin's own end-to-end test, which works on a throwaway copy: `npx playwright test --project admin`.

### Project READMEs

A project page can show its GitHub README. READMEs are fetched and cleaned at build time and stored in
`Frontend/src/generated/readmes/`, refreshed weekly by a GitHub Action. To refresh now:
`gh workflow run readmes.yml` (or the **Refresh READMEs** button in the admin's README tab), or locally
`npm run readmes`. The Action commits to `main`, so pull before using the admin again.

Which README a project uses is its `readme` setting: unset (the repository in its GitHub link), `false` (none), or a
specific repository, folder and branch.
