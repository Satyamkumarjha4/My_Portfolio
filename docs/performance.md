# Performance

The site ships as static files, so performance work is mostly about how much JavaScript the first
visit has to download and run. The numbers below are production builds (`npm run build`), gzip sizes as
reported by Vite; they are what the **bundle budget** checks on every build.

## The budget (`scripts/check-bundle-size.mjs`, part of `postbuild`)

| Check | Limit |
|---|---|
| Entry chunk (what `index.html` loads) | **fails above 180 kB gzip**, warns above 175 kB |
| Any other chunk | fails above 60 kB gzip |
| Markdown or HTML-sanitising library code in any chunk | fails the build |

Cached README chunks (one small chunk per project, loaded only on that project's page) are data: they are
held to the size limit but not to the library scan, and only a chunk that is exactly one
`src/generated/readmes/*.json` file counts as data.

## Where it stands

| | Main JS (gzip) | Notes |
|---|---:|---|
| Before the redesign | about 170 kB | one chunk; the project list and three static pages |
| After the single-page home | 169.7 kB | removed three pages and their components |
| After the README section | 168.6 kB | `ReadmeSection` and the cache loader (+1.4 kB) |
| After `LazyMotion` | **154.4 kB** | `m` elements plus the `domAnimation` feature set instead of the full animation bundle: -14.5 kB |

CSS is about 13 kB gzip (including the README prose and highlight theme). The two READMEs are 2.6 kB and
4.6 kB gzip, loaded only on their own pages. The admin is not in the production build at all.

## What keeps it small

- **Public pages are not route-split.** Splitting the small pages added a request to every landing page
  (measured LCP +0.5 s earlier in the project); a project page is often a direct landing from a shared
  link. Only README data is loaded lazily.
- **No markdown, sanitiser or highlighter in the browser**: READMEs are rendered at build time.
- **`LazyMotion` in strict mode** (`App.tsx`): a leftover `motion.*` is an error, so the saving cannot
  quietly be lost.
- **No runtime data fetching**: the content is in the bundle, so there is no loading state and no request
  waterfall.

## Loading behaviour worth keeping

- The hero name (the largest text) is visible from the first paint: it only slides, it never fades in, so the
  entrance animation does not delay LCP.
- Images below the fold are `loading="lazy"` with explicit size or an aspect-ratio box; a project page's
  cover is `eager` with `fetchpriority="high"`.
- The hero's typed line reserves its height, which removed most layout shift.
- The skills carousel and other motion respect `prefers-reduced-motion`; the carousel has a pause button.

## Measuring

```bash
cd Frontend && npm run build            # prints the sizes; the budget check runs in postbuild
npm run preview:prod                     # then audit http://localhost:4173 in Chrome DevTools or Lighthouse
```

No Lighthouse or real-browser numbers are recorded here: the earlier ones described the old site (with an
API and cold starts) and no longer apply. Take new ones on the deployed site when it matters, with several
runs and a throttled profile, and treat a single run as noise.
