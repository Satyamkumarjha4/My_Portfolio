# Testing

About 800 tests in 56 files, run by `npm test` (vitest) and by CI on every pull request. The aim is
confidence in the behaviour that can hurt: content that would break the site, HTML that must never be
unsafe, the admin that writes to git, and the build guards. Not a coverage number.

```bash
cd Frontend
npm test                                  # everything
npx vitest run src/content/readme         # one folder
npx vitest run scripts/readmes.test.mjs   # one file
npx vitest                                # watch mode
```

Tests run in jsdom for the UI and in node for the scripts and the admin server (`// @vitest-environment
node` at the top of a file). jsdom has no layout, `IntersectionObserver`, `scrollIntoView` or `matchMedia`:
`src/test/setup.ts` provides stand-ins, and `src/test/intersection.ts` is an observer a test can drive.

## What is covered

| Area | Where | What it proves |
|---|---|---|
| Content | `src/content/*.test.ts`, `scripts/validate-content.test.mjs` | The schema accepts every real record and rejects typos, bad slugs and URLs, duplicate ids and slugs, missing image files (including screenshots); sorting, summaries, slugs, per-route head tags and JSON-LD (every real project) |
| README rendering | `src/content/readme/render.test.ts`, `source.test.ts` | **The security suite**: about 90 hostile inputs produce no script, frame, form, `style`, event handler or unsafe URL, only allowlisted attributes and only `readme-` ids; `## Features` never creates `#features`; relative links and images for markdown and raw HTML; paths that escape the repository are refused; highlighting happens after sanitising; headings never become h1 or h2 |
| README script | `scripts/readmes.test.mjs` | With a mocked `fetch`: a 200 writes, a 304 keeps the file untouched, a 404 writes `not-found`, timeouts, 5xx and rate limits keep the old copy and warn, skipped and too-large cases, orphan removal, atomic writes, retries. Also checks the committed cache itself |
| Build guards | `scripts/check-bundle-size.test.mjs`, `check-no-admin.test.mjs`, `readme-isolation.test.mjs`, `no-frames.test.mjs` | The budget fails above 180 kB gzip; library code in a chunk fails the build (only a chunk that is exactly one cached README file is exempt, decided by the build's module list, never by the file's text); the pipeline is never imported by client code; `dangerouslySetInnerHTML` appears once; nothing creates a frame; the admin cannot leak into `dist/` |
| Static output | `scripts/route-pages.test.mjs`, `seo-files.test.mjs`, `vercel-emulator.test.mjs` | Per-project HTML (title, canonical, share image, no 1200x630 tags for other images, JSON-LD, `noindex` 404), the sitemap, the redirects (with and without a trailing slash), the CSP header, a real 404 for unknown paths |
| The site | `src/ui/**`, `src/App.test.tsx` | Sections render in order with one h1 and one h2 each; the navigation (scroll-spy, tab clicks, reduced motion, deep links, scroll restoration); project pages with only the required fields and with every field (no blank headings, no `undefined`); timeline and achievement filters, "Now" marker, "Show all", the lightbox; the README section's visibility rules; the carousel's pause and reduced-motion behaviour |
| The admin UI | `src/admin/**` | The tabbed project editor, the form round trip (saving an untouched real project writes exactly what is stored), validation and jump-to-error, the live preview, the README tab's cache status, the Refresh button |
| The admin server | `admin-server/*.test.ts` | Uses real temporary git repositories (a bare "origin" plus clones): publishing commits exactly one file and its images, refuses when behind, ahead, dirty, on another branch or mid-merge, rolls back when the push fails, undo, the one-at-a-time lock, upload limits and folder allowlist, the request guard, and `gh` calls (argument lists, no shell) |
| Workflow | `scripts/readmes-workflow.test.mjs` | `readmes.yml` has the schedule, the minimal permission, the concurrency group, and commits only the cache folder, only on `main`, only when it changed |

## What is not covered

- **Real Vercel behaviour**: whether `404.html` is served with a 404 status, whether the `/projects/:slug`
  rewrite is needed, trailing-slash handling, whether bot commits are deployed. The local emulator
  approximates Vercel; check these on a preview deployment (see [local-testing.md](local-testing.md)).
- **Real GitHub**: the README script is tested against a mocked `fetch`; run `npm run readmes` to try the
  real API.
- **Visual design and real devices**: there are no screenshot tests. Check pages in a browser, at phone and
  desktop widths, when you change layout (`npm run preview:prod`).
- **Accessibility beyond what the tests assert** (landmarks, names, `aria-current`, focus management):
  run a browser audit on a preview for larger changes.

## Adding tests

- A new content field: add it to the schema, a validation case in `scripts/validate-content.test.mjs`, and
  to the round-trip test in `src/admin/components/project/projectForm.test.ts`.
- A new README rule: add a hostile or tricky input to `render.test.ts`; if it should be removed from the
  output, `expectSafe` already checks the general rules for every case in the list.
- A new admin endpoint: test it with a temporary repository (`admin-server/test-helpers.ts`) and through the
  request guard (see `refresh-readmes.test.ts`).
