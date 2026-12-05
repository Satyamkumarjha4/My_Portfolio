# Portfolio

[![CI](https://github.com/Satyamkumarjha4/My_Portfolio/actions/workflows/ci.yml/badge.svg)](https://github.com/Satyamkumarjha4/My_Portfolio/actions/workflows/ci.yml)

The portfolio of Satyam Kumar Jha: a static site (React 19, TypeScript, Vite, Tailwind 4) deployed on
Vercel. One scrolling home page, a page per project, and content that lives as JSON files in this
repository, edited through a local-only admin that publishes with git.

- `Frontend/` the site, its content, the local admin and the build scripts
- `docs/` how it works: [architecture](docs/architecture.md), [development](docs/development.md), [deployment](docs/deployment.md), [security](docs/security.md), [testing](docs/testing.md), [performance](docs/performance.md)

## Running it

```bash
cd Frontend
npm install        # Node 22.18 or newer
npm run dev        # http://localhost:5173
npm run lint && npm test && npm run build
```

## Editing content

The content (projects, achievements, timeline, skills) is edited in the local admin, which is only
available while the dev server runs.

1. `gh auth login` once (the admin uses the GitHub CLI to follow the deployment and to refresh READMEs).
2. `cd Frontend && npm run dev`, then open <http://localhost:5173/admin>.
3. Choose a table, then add, update or delete a row. The project editor has tabs for the card, the case study, media and README, and a **Preview** tab that shows the real project page.
4. Confirm the change in the dialog (it shows exactly what changes and lets you edit the commit message) with **Commit & push**.
5. The admin commits that one content file (plus the images it needs) and pushes to `main`. Vercel redeploys on every push, usually within a minute, and the dialog follows the deployment.

It will not publish if you are not on `main`, are behind or ahead of `origin/main`, or have uncommitted edits to
that content file: use its **Pull** button, or commit your own work first. **Undo last publish** reverts the last
admin commit.

To try the admin without touching your real checkout, point it at a scratch clone:
`ADMIN_REPO_ROOT=/path/to/clone npm run dev` (see [docs/development.md](docs/development.md)).

### Photos

The hero's photos and the terminus photo live in `Frontend/public/photos/` as WebP. To use your own,
put the original in `Frontend/public/photos/src/` and convert it:

```bash
cd Frontend
cp ~/Pictures/me.jpg public/photos/src/terminus.jpg   # or satyam-1.jpg, satyam-2.jpg, satyam-3.jpg (.jpeg and .png work too)
npm run photos
```

`npm run photos` turns every original there into WebP at quality 80: `terminus` at 2400 and 1200 px wide
(`terminus.webp`, `terminus-1200.webp`), `satyam-1/2/3` at 800 and 400 px (`satyam-1.webp`,
`satyam-1-400.webp`), anything else at 1600 and 800 px. It overwrites the files there (the terminus
placeholder too), never enlarges a small original, applies the camera's rotation and keeps **no
metadata**: no EXIF, no GPS position, no camera details. The originals stay on your machine:
`public/photos/src/` is ignored by git and left out of the build. Commit the `.webp` files. A photo the
site lists but that does not exist yet simply leaves its frame empty.

### Project READMEs

A project page can show its GitHub README. READMEs are fetched and cleaned at build time and stored in
`Frontend/src/generated/readmes/`, refreshed weekly by a GitHub Action. To refresh now:
`gh workflow run readmes.yml` (or the **Refresh READMEs** button in the admin's README tab), or locally
`npm run readmes`. The Action commits to `main`, so pull before using the admin again.

Which README a project uses is its `readme` setting: unset (the repository in its GitHub link), `false` (none), or a
specific repository, folder and branch.
