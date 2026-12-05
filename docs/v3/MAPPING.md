# v3 content: how `content-v3.json` maps onto the schema

The schema is `Frontend/src/content/schema.ts`; the content is in `Frontend/src/content/*.json`
and `Frontend/src/config/site.ts`. Phase 2 added what phase 1 could not hold.
`content-v3.json` is the source, except where "Content fixes" below says otherwise.

## Projects (`projects.json`)

| Source field | Stored as |
|---|---|
| `tier` | `tier`. `featured` stays for the current UI |
| `status` | `caseStatus`. `status` stays for the current UI (`active` → in-progress, the others → completed) |
| `code`, `opened`, `repoLabel` | same names |
| `period` | `period: { start, end }` months. The label is derived (`periodText`); `periodLabel` overrides it |
| `shots` | `screenshots: [{ src, alt, caption }]`, one per image that exists (see Screenshots) |
| `graph`, `graphNote`, `system` | `architecture: { nodes, edges?, note?, system? }`. No edges = a straight line. The old image field is now `architectureImage` |
| `learned`, `concepts` | same names. The "What I learned" text is built from them (`learningsText`) |
| `numbers` | `numbers`. The `metrics` cards of the current UI stay beside them |
| `links` | `links: [{ label, url, kind }]`. The first repo and live link must equal `githubUrl` and `demoUrl`. A `{ label, kind: "note" }` entry is a line without a link (Movie Buddy's TMDB attribution) |
| `facts` | `facts: [{ k, v }]` |
| `stack` | `stackDetails: [{ name, purpose }]` (the same shape, so there is one copy) |
| `video` | `video: { youtubeId, title }`. The source has none |

## Work (`work.json`, new)

One record per company, with its case files. `WORK` timeline entries keep their text for the current
UI and carry `slug`, `start` and `end`; validation fails if the months disagree with `work.json`.
Case-file text may not contain digits for Astroraaga.

`roleLine` of a case file and `lineTitle` of a company come from the prototype, not the source.

## Stops and education (`timeline.json`, `achievements.json`)

All stops and both education records are stored, with `slug`, `highlight`, `future`, `start`, `end`,
`tagline`, `overview`, `role`, `skills`, `facts` and `lineTitle` where they apply.

- `now` is `now` plus `statusLine` in `src/config/now.ts` (re-exported by `site.ts`). The "Now" stop is
  generated (`src/content/line.ts`) in the month of `asOf`, not the visitor's clock.
- Each line card's tag line ("PROJECT · ACTIVE") and plain name are derived in `buildLine`, not stored.
- A certificate's tagline ("issuer. overview") and its issuer and month facts are derived, not stored.

## Identity (`site.ts`)

`roleLine`, `statusLine`, `bio` (the hero's paragraph), `journeyIntro` (under "My journey"), `location`, `terminus`, `now`, `photos`.
`shortTitle` is still written where it is shown (`index.html`, `pages.json`).

## Toolkit (`techStacks.json`)

The 8 groups are the categories, in the order the file first names them; `order` is the position inside
a group. "Also familiar" is shown as plain text. The toolkit has no icons (the `iconName` field is unused
by the site) and no self-ratings: each skill shows how many entries of the line use it.

## Screenshots

`public/project_images/<slug>/<n>.webp` is 1600 px wide, with `<n>-800.webp` beside it; the pages build
the `srcset` from that naming (`src/content/images.ts`). Screenshot 1 is also the cover (`imageUrl`,
`imageAlt`). A cover added in the admin is a single file and gets no `srcset`.

Share cards are generated per route at build time (`scripts/og-images.mjs`, into `public/og/`), so
screenshots are not used as share images.
`public/project_images/placeholder.svg` stays for a project added without a picture.

Where a shot did not come from the app as deployed or committed (December 2026):

- Car price: run locally with scikit-learn 1.6.1. The live app cannot load its model with a newer one.
  The app clears its form on submit, so the same values were typed back in beside the price.
- Contact Manager: run locally with an empty database, because the live one is shared by all visitors.
- DBLLM: run locally with another planner model, because the committed ones answered 404.

## Case files (`src/content/files.ts`)

Each case file is derived from the records above; nothing is stored for it.

- Cover fields follow the prototype: OPENED/DATE, STATUS, ROLE for projects; PERIOD, ROLE, PROMOTED, MODE
  for a company; PERIOD, COMPANY, ROLE for a company's case file; DATE, ROLE, RESULT for a hackathon (RESULT
  is the `result` fact, else "Participation"); DATE and TYPE (or ISSUER, DATE, TYPE) for the rest; FROM and
  ROLE for the next station.
- A company's code is the prefix of its case files' codes (`W-02 / A` → `W-02`); its tags are the first tag
  of each of its case files.
- Files with no code of their own are numbered oldest first per group: `E-` education, `H-` hackathons,
  `C-` certificates, `M-` milestones (sport records, Now, the next station).

## Not stored

| What | Why |
|---|---|
| `kind`, `statusText`, `repoUrl`, `when` and `label` texts | derived from other fields |
| `problem` of stops | empty in every record |
| `end` of the B.Tech | the source gives only the year 2027; the date text keeps it |
| `identity.resumeUrl` | "PENDING" in the source; the current link is kept |
| `_readme`, `rules`, `dropped` | not content |

## Missing from the source

- Screenshots for these `shots` captions (not in `projects.json` until the images exist):
  Socra “Staff console: model routing”;
  MedPredict AI “Patient history (invented data)”; DBLLM “‘Delete all rows’ refused”, “Insert form filled from a sentence”;
  Movie Buddy “A non-superhero pick”; Food item detection “Its JSON list”.
- `public/photos/satyam-1..3.jpg`.
- The terminus photo: `public/photos/terminus.webp` (2400×1350) and `terminus-1200.webp` are a neutral
  placeholder; replace both (and `site.terminus.photo.alt`).
- Demo videos.
- Team size for MedPredict AI and Binge+ (both team projects).
- Tags for a company (only its case files have them).

## Decisions to check

- Certificates are dated from their `label`.
- Smart India Hackathon 2024 and 2025 and Code Nakshatra 2026 have no day, so they start on the 1st of the month.
- Slugs follow the source (`binge`, `car`, `contact`, `movie`, `ttt`), so the old `/projects/...` URLs changed.
- JEE preparation carries no details, as requested.

## Content fixes (not in `content-v3.json`)

Carry these over if content is generated from the source file again.

- MedPredict AI and Food item detection have `readme: false`.
- The B.Tech date text is "2023 – 2027 (expected)", so the "Now" marker shows.
- The data science bootcamp certificate is dated 2026-12-03.
- The five old project slugs redirect to the new ones (`Frontend/vercel.json`).
- The hero shows `identity.roleLine` as a static line; the footer shows `identity.terminus.line`.
