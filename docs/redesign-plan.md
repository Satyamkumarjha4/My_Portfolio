# Portfolio redesign plan

> **Status: completed.** All six phases were implemented and merged (schema and admin, project pages,
> single-page home, timeline and achievements, README pipeline, polish). This document is kept as a record
> of the analysis and the decisions; the code and the other documents in this folder describe the system
> as it is now ([architecture](architecture.md)). Where this plan and the code differ, the code is right
> (for example: the phases were renumbered, `/about` `/projects` `/info` redirect to the home page, and
> Option A of the timeline and Option 1 of the achievements were built).

## Approved decisions (these override anything below that disagrees)

**Hard rule for the whole redesign: build structure and views only.** Do not change, replace, remove, hide, reorder, rewrite or "fix" any existing content (projects, titles, descriptions, links, tech stacks, tags, achievements, timeline, demo URLs). The owner updates content through the admin later. The only data changes allowed are the ones a schema migration needs in order to work.

- **Phase order** (replaces the table in section I):
  1. Schema v2 + migration + admin.
  2. Project pages + SEO.
  3. Single-page home + nav. This phase also removes `imageOnRight` and `caseStudy` from the schema and data, and deletes `scripts/migrate-content-v2.mjs`.
  4. Timeline + achievements.
  5. README pipeline.
  6. Polish.
- **README section** (phase 2 onwards) hides itself cleanly when no cache file exists. No cache exists until phase 5.
- **J1 home order:** Hero, Projects, Skills, About, Contact.
- **J5, J6, J13:** no action now. All 5 projects stay as they are. Do not set `featured`, `status` or `readme` on any project. README opt-outs are decided in phase 5.
- **J9:** yes, thumbnails instead of the Drive iframe (implemented in phase 4).
- **J14:** `summary` max 160 characters.
- **All other J answers:** take the recommendation written in section J.

**Schema adjustments for the no-content-changes rule** (these override section B):
- Project `summary` is **optional**. Wherever a summary is needed (cards, meta description), fall back to `description` truncated to 160 characters at a word boundary. The migration must **not** write a summary.
- Project `slug` is **required**. The migration generates it, with these overrides: `binge-plus`, `car-price-predictor`, `contact-manager`, `movie-buddy`, `tic-tac-toe-ai`.
- The migration does **not** write `readme`, `featured` or `status`.
- Achievements: `certificate` is renamed to `credentialUrl` (`""` values dropped). `issuer` and `category` are added, inferred as in B.3, but every **title stays unchanged** (the " – NPTEL" style suffixes are not stripped). `featured` is not set.
- Everything else in `projects.json`, `achievements.json`, `timeline.json` and `techStacks.json` stays byte-for-byte identical except for the key additions and renames above.

---

- Written 2026-11-30 against branch `static-site`, HEAD `09b0e4f`. Analysis only: no source file was changed.
- Things I ran to check facts: `npm run build` (writes only the gitignored `dist/`), `npm test`, `gh api` calls on every project repo, and `curl` on every demo URL.
- **UNVERIFIED** marks anything I could not confirm from code or a command.
- Paths are relative to `Frontend/` unless they start with `.github/`, `docs/` or `/`.

---

## 0. Decisions at a glance

1. **Home `/`** becomes one scrolling page: Hero → Skills → About (Timeline, Achievements) → Projects → Contact (footer). The order comes from one `SECTIONS` array, so swapping Projects and Skills is a one-line change (see J1, where I recommend Projects second).
2. **Navigation** is a sticky header that is always visible, with section tabs. Scroll-spy uses one `IntersectionObserver`. On mobile the tabs become a horizontally scrollable strip and the hamburger menu goes away.
3. **`/projects/:slug`** is a new page. Curated fields are the main content. The GitHub README appears as a collapsible "From the repository" section.
4. **READMEs are rendered at build time, never at runtime.** `scripts/readmes.mjs` fetches each README, renders it with unified (remark/rehype), sanitises it, rewrites relative URLs and highlights code. It writes the result to a **committed cache** in `src/generated/readmes/<slug>.json`.
   - The Vercel build only reads that cache. It makes no network calls, so a GitHub outage cannot break a build.
   - **Refresh:** a weekly scheduled GitHub Action (which can also be run by hand) runs the script and commits the cache only when something changed. `npm run readmes` does the same locally.
5. **Only 2 of the 5 projects have a README worth showing** (§2.4). That is why curated fields are the main content and the README is optional per project (`readme: false`).
6. **Achievements** become a filterable card grid with a "featured" row. I recommend replacing the Google Drive iframe with self-hosted thumbnails plus an external credential link, which lets the CSP set `frame-src 'none'`.
7. **Timeline:** keep today's layout, and add type colours and icons, filter chips, a "current" marker, and lighter animation.
8. **`/about`, `/projects` and `/info`** are removed and become 308 redirects. From Info, the footer keeps only a one-line "About this site" with a source link.
9. **Animation:** wrap the app in `<MotionConfig reducedMotion="user">`. Today **framer-motion animations ignore `prefers-reduced-motion`**: the CSS rule in `src/index.css` only covers CSS animations, and there is no `MotionConfig` anywhere in `src/`. Each section animates once on enter, and there are no infinite decorative loops.
10. **Bundle:** the main chunk is measured at **532.86 kB / 170.23 kB gzip** today. The project page stays in the main chunk and README HTML loads lazily per project. A new postbuild budget check fails the build above 180 kB gzip.

---

## 1. Current state (verified)

| Area | Fact | Where |
|---|---|---|
| Routes | `/`, `/about`, `/projects`, `/info`, plus `/contact`→`/#contact` and `/status`→`/info` redirects, and dev-only `/admin/*` | `src/App.tsx:40-49`, `vercel.json` |
| Pages | `Home` = `Hero` + `Techrow` + `ProjectsShowcase` (first 3 projects, linking to `/projects#<uuid>`)<br>`About` = `AboutHero` + `Timeline` + `AchievementGrid`<br>`Projects` = `ProjectHero` + `ProjectDetails` ×N (alternating, via `imageOnRight`)<br>`Info` = `InfoHero` + `Features` + `FuturePlans` | `src/ui/features/*.tsx` |
| Content | 5 projects, 23 tech stacks, 7 timeline items, 10 achievements. Validated in `prebuild` by `scripts/validate-content.mjs` → `src/content/validate.ts` → zod `strictObject` schemas | `src/content/*` |
| Project fields | `id, title, description, techStack[], tags[], imageUrl, githubUrl, demoUrl (required), imageOnRight, sortOrder?, caseStudy?`. **All 5 `caseStudy` values are `null`.** All `sortOrder` are 0, so order is by title | `projects.json` |
| Achievement fields | `id, title, date, overview, certificate?`. 7 certificates are Google Drive `/view` links and 3 are `""` (legacy) | `achievements.json` |
| Certificates | `CertificateModal` puts `url.replace("/view","/preview")` in an iframe. CSP `frame-src` = `drive.google.com docs.google.com drive.usercontent.google.com` | `CertificateModal.tsx:85`, `vercel.json` |
| CSP | `img-src 'self' data: https:` already allows GitHub image hosts. `connect-src 'self'` | `vercel.json` |
| Static HTML per route | `postbuild.mjs` → `route-pages.mjs` writes `dist/<route>/index.html` with head tags from `src/config/pages.json`. `usePageMeta(path)` re-applies the same tags in the SPA | `scripts/`, `src/ui/hooks/usePageMeta.ts` |
| 404 | Unknown paths get a plain-text Vercel 404 (the emulator returns `404: NOT_FOUND`). No `404.html` | `scripts/vercel-emulator.mjs:114` |
| Nav | Fixed header that hides on scroll-down. Desktop tabs are route links (`activeTab === pathname`). Mobile is a hamburger dialog with a focus trap. Skip link to `#main-content` | `Navbar.tsx` |
| Theme | Dark only (`bg-gray-900` everywhere, `theme-color #111827`). No light mode or toggle | — |
| Admin | Dev-only Vite middleware. Every publish commits exactly one content file plus its new or changed images to `main`, after a preflight (not behind or ahead, clean paths). Upload goes to `public/project_images/` only, max 1 MB | `admin-server/publish.ts`, `upload.ts` |
| Leak guard | `check-no-admin.mjs` scans `dist/` for the sentinel, `__admin`, `X-Admin-Request` and `Admin-*.js` | `scripts/check-no-admin.mjs` |
| Tests | 129 passing (vitest, jsdom). The jsdom setup does not mock `IntersectionObserver` or `scrollIntoView` | `src/test/setup.ts` (one line) |
| CI | lint → test → build → `npm audit`. `main` has **no branch protection or rulesets** | `.github/workflows/ci.yml`, `gh api` |
| Build | `index-*.js` 532.86 kB (170.23 gz), CSS 68.11 kB (11.24 gz), one chunk. Vite warns about it being over 500 kB | `npm run build` on 2026-11-30 |

---

## 2. Target design

### 2.1 Home page sections

| # | Section id | Content | Source component (today → after) |
|---|---|---|---|
| a | `top` (no tab; the logo scrolls here) | Hero. "View Projects" → `#projects`, "Get in Touch" → `#contact` | `Hero` (CHANGE: links; h1 must not start at `opacity:0`, see F4) |
| b | `skills` | Category filter + tech cards | `Techrow` (wrapped in `<Section>`) + `TechCarousel` |
| c | `about` | Short intro paragraph, then **`timeline`** (h3) and **`achievements`** (h3) | `Timeline`, `AchievementGrid` (both reworked, §3 and §4) |
| d | `projects` | Short cards for **all** projects (5 today), sorted featured first, then `sortOrder`, then title. If there are more than 6, show 6 plus a "Show all N" button | `ProjectGrid` → `ProjectsSection`, `ProjectCard` rewritten |
| e | `contact` | Footer | `Footer` (CHANGE, §5) |

**Project card (short):**
- Image at 16:9 (`aspect-video object-cover object-top`, explicit `width`/`height`, `loading="lazy"`).
- Title, plus a status badge if set.
- `summary` clamped to 2 lines.
- Up to 4 `tags`, then "+N".
- Footer row: "Case study →", plus GitHub and Live icon buttons.
- The whole card is clickable through the *stretched-link* pattern: the title `<a>` has an `::after` overlay, and the icon buttons sit above it with `relative z-10`. This avoids nested interactive elements.
- The 3D tilt, glow and shine effects in today's `ProjectCard.tsx` are dropped. That is about 200 lines with per-mousemove springs.

### 2.2 Project page `/projects/:slug`

Order is chosen for a skim reader: identity, then impact, then narrative, then depth. `ProjectPage` builds one array of `{ id, title, show, render }` and filters it on `show`. Every section renders **only when its data is non-empty**, and the "On this page" list comes from the same filtered array, so a blank heading is impossible by construction.

| # | Section | Data (C = curated in admin, R = README, D = derived) | Empty rule |
|---|---|---|---|
| 0 | Back link "← All projects" (→ `/#projects`) and breadcrumb | — | always |
| 1 | **Hero:** h1 `title`, one-line pitch `summary`, status badge, `period`, buttons **GitHub** (`githubUrl`) and **Live demo** (`demoUrl`), cover `imageUrl` (eager, `fetchpriority="high"`) | C | Badge hidden if no `status`. Live button hidden if `demoUrl` is null or `status === 'archived'` |
| 2 | **At a glance** `<dl>`: Role · Period · Team (`teamSize` 1 → "Solo") · Status · Type · Stack (chips from `techStack`, first 8 then "+N") | C | Each row hidden when empty. If only "Stack" is left, the block is replaced by a chip row under the hero |
| 3 | **Results**: stat tiles (`metrics[]`: value, label, optional context). *Moved up from the starting point:* impact numbers first | C | hidden |
| 4 | **Overview**: existing `description` (5000 chars). *New:* every project has body text from day one | C | always present (required) |
| 5 | **The problem** (`problem`) | C | hidden |
| 6 | **Approach & architecture** (`approach` + optional `architecture` figure: src, alt, caption) | C | hidden if both are empty. Figure alone is allowed |
| 7 | **Key features** (`highlights[]`, 3–6 bullets) | C | hidden |
| 8 | **Tech stack** table, Tech \| Used for (`stackDetails[]`) | C | hidden. The stack is still shown as chips in "At a glance" |
| 9 | **Challenges & learnings**: two columns on ≥ md (`challenges`, `learnings`) | C | each column hidden if empty, the section if both are |
| 10 | **Screenshots**: grid of `screenshots[]` (src, alt, caption). Click opens `ImageLightbox` | C | hidden |
| 11 | **From the repository**: `<details>` with the summary "README.md · owner/repo · fetched 12 Nov 2026 · View on GitHub ↗" | R | Hidden unless the cache `status === 'ok'` and there are ≥ 200 chars of text after removing a leading title h1 (this rule hides the 13-byte `AI_Projects` README). **Open by default** when fewer than 2 of sections 5–9 render |
| 12 | **Prev / next** project, by the same order as the home grid, with titles. No wrap-around: the first item has no "prev" | D | hidden if there is only one project |

Other changes from the starting point:
- An "On this page" list sticks in the right column at ≥ `lg` and is hidden on mobile. It uses the same `useScrollSpy`.
- Screenshots and the README stay near the end: the cover image already shows the product, and the README is reference material.
- Long text fields (`problem`, `approach`, `challenges`, `learnings`, `description`) use today's `CaseStudy.blocks()` rules: blank line = paragraph, `## ` = heading. The plan adds `- ` = bullet. The result is generalised into a `RichText` component. No markdown parser ships to the client.
- An unknown slug renders the existing `NotFound` component, and on Vercel `dist/404.html` (see D).

### 2.3 Per-project SEO

- A new module, `src/content/meta.ts`, is shared by `usePageMeta` and `postbuild` so the browser and static HTML never drift. It uses erasable TypeScript, like `validate.ts`, so Node can import it.

| Route | title | description | og:image | canonical |
|---|---|---|---|---|
| `/` | from `pages.json` (unchanged) | from `pages.json` | `/og-image.png` 1200×630 | `/` |
| `/projects/<slug>` | `"<title> \| Satyam Kumar Jha"` (title cut to 60 chars at a word) | `summary` (≤ 160 by schema) | absolute `imageUrl` | `/projects/<slug>` |

- **`og:image` sizes.** `index.html` hard-codes `og:image:width/height` as 1200×630. The screenshots are 1200×542, 861×736, 1200×579, 1200×580 and 861×736, so `renderRoutePage` must **remove** those two tags for project routes (they are optional), or read the PNG header. Removing them is simpler.
- **`og:image:alt`** = `imageAlt ?? title`.
- **Optional JSON-LD:** a second `<script type="application/ld+json">` with `SoftwareSourceCode` (name, description, codeRepository, url, author → Person).
- **Sitemap:** `/` plus every `/projects/<slug>`. Remove `/about`, `/projects` and `/info`.

### 2.4 README audit (checked with `gh api` on 2026-11-30)

| Project (current title) | `githubUrl` | What it resolves to | README | Quality | What's missing | Proposed `readme` |
|---|---|---|---|---|---|---|
| Binge+ – Movie & Web Series Explorer | `github.com/binge-plus` | **A user account, not a repo** (5 public repos: BINGE-PLUS, -ADMIN, -INFRA, -ANSIBLE, -SCRIPTS) | `BINGE-PLUS/README.md`, 3.3 kB | An infra "Prerequisites Setup Guide": repo clone order, GitHub secrets, `your-org` placeholder URLs. **Not a product README** | What Binge+ is, features, screenshots, architecture, live link. Content clash: the description says MongoDB and the tags say MERN, but `techStack` says Prisma/Postgres/Supabase ("Postgress" typo). Demo `http://34.61.33.171:3000/` **timed out (10 s)** | `false` until a product README exists (J5) |
| Car Price Prediction Web App | `Satyamkumarjha4/Car_Price_Predictor` | public repo, `main` | 4.1 kB | **Good**: overview, features, stack, models, project tree, pipeline, setup, deployment, future work | No screenshots. Says "91% accuracy" for a regression model (should be R²). `<repo-link>` placeholder. No images, so no rewriting is needed. Render demo **timed out (10 s)**, probably a cold start (UNVERIFIED) | auto |
| Contact Manager Streamlit App | `…/CodSoft/blob/main/STcontact.py` | **One file** inside an internship-tasks repo | `CodSoft/README.md`, 0.8 kB, raw HTML (`<h1># CodSoft</h1>`) | Describes the password generator, calculator, RPS and to-do apps. **Never mentions the contact manager** | The description says "PyQt5 desktop app" but the title, stack and demo are Streamlit (the repo has both `contactmanager.py`/`.ui` and `STcontact.py`) | `false` |
| Movie Buddy – Recommendation Engine | `Satyamkumarjha4/Movie_Recomendation_System` | public repo | 9.7 kB | **Very thorough**: TOC, architecture, modules, setup, FAQ | No screenshots, no live-demo link, no evaluation. TOC uses `#anchors` (a test case for anchor rewriting). `<repo-link>` placeholder. Long, so it collapses by default | auto |
| Tic-Tac-Toe Game with AI | `…/AI_Projects/blob/main/tic-tac.py` | One file in a 3-file repo | **13 bytes** (`# AI_Projects`) | Empty | Everything | `false` (the empty rule would hide it anyway) |

Streamlit demos returned `303` (normal Streamlit redirect; the app may be asleep). Consequence: curated content is the main content for every project, and the README is a bonus for Car Price and Movie Buddy.

---

## 3. Timeline: two options

Today `Timeline.tsx` + `TimelineCard.tsx` do the following:
- Alternating cards around a centre line on desktop, and a left rail below 760 px.
- A scroll-linked progress line, plus an "active" card that does `setState` on every `scrollYProgress` change.
- Cards re-animate every time they enter or leave the viewport (`useInView(..., { once: false })`).
- The type icon already exists: GraduationCap, Briefcase, or Code.

The data has 4 HACKATHON items, 3 EDUCATION items and **0 WORK** items.

**Option A — Refined rail (keeps today's structure).**
```
[ All 7 ] [ 🎓 Education 3 ] [ 🏆 Hackathons 4 ]        ← chips; types with 0 items are hidden
        2023 – 2027 (Expected)  ● NOW
   ┌──────────────────────────┐ │
   │ 🎓 B.Tech CSE, MAIT      │─●  indigo node, ring pulse only if motion is allowed
   │ CGPA 8.7 (badge)         │ │
   └──────────────────────────┘ │ ┌──────────────────────────┐
                                ●─│ 🏆 Smart India Hackathon │  amber node
                                │ │ AI/ML & DBMS Developer   │
```
- Type tokens: EDUCATION = indigo + `GraduationCap`, WORK = emerald + `Briefcase`, HACKATHON = amber + `Trophy`.
- Filter chips are `aria-pressed` buttons with count badges, plus a polite live region ("Showing 4 hackathons").
- **Current marker:** derived from the `date` label (`/present|expected|current/i`), so no schema change. A "Now" badge appears and the node gets a static ring. An optional `current?: boolean` override is added only if the derivation turns out wrong.
- The `remarks` field becomes a small badge.
- The static centre line stays. The **progress line and the per-scroll active index are removed** (they cost a `setState` per scroll frame and add little).
- Cards animate once (`once: true`).
- Mobile: single left rail, cards full width, description clamped to 3 lines with "More".
- Trade-offs: least change, keeps the look. Seven cards remain tall on a single page (about 1.5 screens on desktop).

**Option B — Two compact columns.**
- On desktop, an "Education" column sits beside an "Experience & hackathons" column. On mobile they stack.
- Each entry is a compact row: icon, title, period, remarks badge. The description sits behind a disclosure.
- No filters: the grouping does that job.
- Trade-offs: about half the height and very scannable. It loses the timeline look and changes behaviour more than the brief allows ("keep it working as it is today").

**Recommendation: A.** It meets the brief and is mostly deletion plus tokens. If the finished page feels long, A's chips plus a "show 4 more" cap get most of B's height savings.

---

## 4. Achievements: two options

**Certificate opening decision.** Today the card opens a modal that iframes Drive `/preview`, which is why the CSP allows three Google `frame-src` hosts. Drive previews are heavy third-party pages (UNVERIFIED size, typically more than 1 MB), set Google cookies, render poorly on mobile, and break if sharing changes.

**Recommendation:**
- Show a self-hosted thumbnail (`image`: about 800 px WebP, 30–60 kB, in `public/achievement_images/`).
- Clicking the thumbnail opens a lightweight `ImageLightbox`, the same one the screenshot gallery uses.
- A "View credential ↗" link opens `credentialUrl` (Drive or the issuer's verify page) in a new tab.
- Then `CertificateModal.tsx` is deleted and the **CSP becomes `frame-src 'none'`**.
- Cards without a thumbnail show an issuer tile (initials plus a category icon) instead, so this works before any thumbnails exist.

**Option 1 — Featured row + filterable grid (recommended).**
```
Featured
┌───────────────┬──────────────────────┐ ┌───────────────┬───────────────────┐
│ [thumbnail]   │ ★ Python for Data    │ │ [thumbnail]   │ ★ Data Analytics  │
│               │ Science — Top 5%     │ │               │ with Python       │
│               │ NPTEL · Nov 2024     │ │               │ NPTEL · Apr 2025  │
│               │ View credential ↗    │ │               │ View credential ↗ │
└───────────────┴──────────────────────┘ └───────────────┴───────────────────┘
[ All 10 ] [ Certifications 7 ] [ Awards 1 ] [ Other 2 ]     Sort: Newest ▾
┌──────────┐ ┌──────────┐ ┌──────────┐
│ [thumb]  │ │ [NP]     │ │ [thumb]  │   16:9 thumb or issuer tile
│ Title    │ │ Title    │ │ Title    │   issuer · Mon YYYY
│ 2 lines… │ │ 2 lines… │ │ 2 lines… │   overview clamped to 2 lines; "More" expands
│ Verify ↗ │ │          │ │ Verify ↗ │
└──────────┘ └──────────┘ └──────────┘          [ Show all 10 ]  (first 6 shown)
```
- Up to 3 `featured` items are pinned (they are excluded from the grid below under "All").
- Category chips hide categories with zero items.
- The sort toggle is kept from today.
- Trade-off: visual and recruiter-friendly, but thumbnails mean a one-off job of exporting 7 images.

**Option 2 — Grouped compact list.**
- One heading per category ("Certifications (7)"), then one line per item: `★ Python for Data Science (Top 5%) …… NPTEL · Nov 2024 · Verify ↗`.
- No images and no modal. Very dense: the whole section fits on one screen.
- Trade-off: zero media upkeep, but it looks plain next to the project cards.

**Recommendation: Option 1, with the issuer-tile fallback.** It ships immediately without thumbnails, and thumbnails can be added one by one through the admin.

---

## 5. Removed pages and redirects

| Old URL | New | How |
|---|---|---|
| `/about` | `/#about` | `vercel.json` 308 + dev `<Navigate>` |
| `/projects` | `/#projects` | same |
| `/info` | `/` | same |
| `/status` | `/` (was `/info`, which would now chain) | same |
| `/contact` | `/#contact` | unchanged |
| `/projects#<uuid>` (old `ProjectCard` link) | lands on `/#projects` | A `Location` fragment replaces the request's fragment, so the uuid is lost. Accepted (J10) |

**Info content.**
- `Features` ("hidden features") are UI tips, one of which works around a bug ("if the cards are not visible, try scrolling once").
- `FuturePlans` describes a database backend and CRUD API that the repo has since **removed** (commit `09b0e4f` and earlier).
- Both are dropped. What moves into the footer:
  - "Made Using" column → **"About this site"**: "React 19, TypeScript, Tailwind CSS, Framer Motion. Content in JSON, deployed on Vercel. Source ↗" (`site.github.repoUrl`), plus "Last updated <build date>" (a Vite `define`).
  - "Quick Links" column → section links (Skills, About, Projects, Contact).
  - The hero's click-to-toggle profile photo gets a `title`/tooltip hint instead of an Info-page explanation.

Footer fixes while it is open:
- Remove the infinitely pulsing heart.
- `<motion.p>` wraps a `<div>` (invalid HTML, `Footer.tsx:86-95`).
- Contact details and the resume button are unchanged.

---

## A. Inventory

| File | Status | Why |
|---|---|---|
| `src/App.tsx` | CHANGE | Routes: `/`, `/projects/:slug`, dev `<Navigate>` for `/about` `/projects` `/info` `/status`. `ScrollToTop` → restore scroll on POP, instant scroll to a hash on load. `<MotionConfig reducedMotion="user">` |
| `src/main.tsx` | KEEP | |
| `src/index.css` | CHANGE | `--header-h`, `html { scroll-padding-top }`, `.readme` prose styles, about 1.5 kB of highlight.js token colours |
| `index.html` | KEEP | `route-pages` edits tags per route (og width/height removal is done there) |
| `vite.config.ts` | CHANGE | `define` build date for the footer |
| `vercel.json` | CHANGE | Redirects, a `/projects/:slug` rewrite, CSP `frame-src 'none'` (Phase 5) |
| `package.json` | CHANGE | Scripts `readmes`, `migrate:v2`. 10 devDependencies (§E) |
| `src/config/pages.json` | CHANGE | Keep only `/`. Project routes come from `meta.ts` |
| `src/config/site.ts` | KEEP | |
| `src/content/schema.ts` | CHANGE | New project and achievement fields (§B) |
| `src/content/enums.ts` | CHANGE | `PROJECT_STATUSES`, `PROJECT_TYPES`, `ACHIEVEMENT_CATEGORIES` |
| `src/content/validate.ts` | CHANGE | Slug uniqueness. `IMAGE_FIELDS` (flat) → `imageRefsOf(name, record)` covering nested `screenshots[].src`, `architecture.src` and achievement `image`/`credentialUrl` |
| `src/content/sort.ts` | CHANGE | Projects: featured → sortOrder → title. Achievements: unchanged (featured is handled in the UI) |
| `src/content/derive.ts` | CHANGE | `isCurrentLabel(date)` for the timeline marker |
| `src/content/slug.ts` | NEW | `slugify()` and `uniqueSlug()`, shared by the migration, admin server and admin UI |
| `src/content/meta.ts` | NEW | `routeMeta(projects)` → `[{path,title,description,image,imageAlt}]`, used by `usePageMeta` and `postbuild` |
| `src/content/readme/source.ts` | NEW | `resolveReadmeSource(project)` (pure) |
| `src/content/readme/render.ts` | NEW | `renderReadme(md, ctx)` → `{html, headings, textLength}` (pure, Node-only, never imported by `src/ui`) |
| `src/generated/readmes/*.json` | NEW | Committed README cache, one file per slug |
| `src/content/projects.json`, `achievements.json` | CHANGE | Migration (§B) |
| `src/content/timeline.json`, `techStacks.json` | KEEP | |
| `src/ui/features/Home.tsx` | CHANGE | Renders the `SECTIONS` array inside `<main>` |
| `src/ui/features/ProjectPage.tsx` | NEW | §2.2 |
| `src/ui/features/About.tsx`, `Projects.tsx`, `Info.tsx` | REMOVE | Folded into Home or dropped |
| `components/AboutHero`, `InfoHero`, `ProjectHero`, `Features`, `FuturePlans` | REMOVE | Page heroes and Info content |
| `components/ProjectDetails`, `ProjectImage`, `ProjectInfo` | REMOVE | The alternating list layout goes away (`imageOnRight`) |
| `components/CaseStudy.tsx` | CHANGE → `RichText.tsx` | Same safe text-block renderer, plus `- ` bullets |
| `components/CertificateModal.tsx` | REMOVE | Replaced by `ImageLightbox` + external link (Phase 5) |
| `components/Navbar.tsx` | CHANGE (rewrite) | Section tabs, scroll-spy, always visible, no hamburger |
| `components/Footer.tsx` | CHANGE | §5 |
| `components/Hero.tsx` | CHANGE | Hash links. h1/LCP fix (F4) |
| `components/ProjectGrid.tsx` | CHANGE → `ProjectsSection` | All projects, featured first, "Show all" |
| `components/ProjectCard.tsx` | CHANGE (rewrite) | Short card, stretched link, no 3D |
| `components/Timeline.tsx`, `TimelineCard.tsx` | CHANGE | §3 Option A |
| `components/AchievementGrid.tsx`, `AchievementCards.tsx` | CHANGE (rewrite) | §4 Option 1 |
| `components/Techrow.tsx` | CHANGE | `<Section id="skills">` wrapper. The heading animates on view, not on mount |
| `components/TechCarousel.tsx` | CHANGE (small) | No auto-scroll under reduced motion, and a pause button (WCAG 2.2.2) |
| `components/TechCard`, `TechTypes`, `brandIcons`, `CircularProgress`, `Window`, `ProfileImage`, `ErrorBoundary`, `AsyncState`, `ScrollToTopbutton` | KEEP | `ScrollToTopButton` moves onto Home and ProjectPage |
| `components/Section.tsx` | NEW | `<section id aria-labelledby>`, h2 with `tabIndex=-1`, reveal-once wrapper |
| `components/FilterChips.tsx` | NEW | Shared by Timeline and Achievements |
| `components/ImageLightbox.tsx` | NEW | Reuses `useFocusTrap` and `useEscapeKey` |
| `components/project/*` | NEW | `ProjectHeader`, `AtAGlance`, `Metrics`, `StackTable`, `Gallery`, `ReadmeSection`, `ProjectPager`, `OnThisPage` |
| `src/ui/hooks/useScrollSpy.ts` | NEW | F2 |
| `src/ui/hooks/usePageMeta.ts` | CHANGE | Takes a `RouteMeta` (from `meta.ts`) instead of a path, and also sets `og:image` |
| `src/ui/hooks/useContent.ts` | CHANGE | `useProject(slug)`, `loadReadme(slug)` via `import.meta.glob` (lazy) |
| `useEscapeKey`, `useFocusTrap`, `useMediaQuery`, `utils/safeUrl` | KEEP | |
| `src/test/setup.ts` | CHANGE | Mocks for `IntersectionObserver`, `scrollIntoView` and `matchMedia` |
| `src/admin/components/ProjectModal.tsx` | CHANGE (large) | §C |
| `src/admin/components/ProjectsTable.tsx` | CHANGE | Columns |
| `src/admin/components/AchievementModal.tsx`, `AchievementsTable.tsx` | CHANGE | New fields and columns |
| `src/admin/components/RowListEditor.tsx` | NEW | Repeatable rows for `highlights`, `stackDetails`, `metrics` and `screenshots` |
| `src/admin/api.ts` | CHANGE | Upload `dir` parameter |
| other `src/admin/**` | KEEP | |
| `admin-server/upload.ts` | CHANGE | `dir` from the allowlist `project_images` or `achievement_images` |
| `admin-server/publish.ts` | CHANGE | Commits nested image refs via `imageRefsOf` |
| `admin-server/content-store.ts` | CHANGE | `normalizeItem`: drops blank optional fields (`''`, `[]`, `null`). On create, fills `slug` from `uniqueSlug(title)` if blank |
| `admin-server/diff.ts` | CHANGE (maybe) | Readable diff of arrays of objects (UNVERIFIED: current formatting of nested values) |
| `admin-server/plugin.ts`, `config.ts`, `deploy.ts`, `git.ts`, `guard.ts`, `errors.ts` | KEEP | |
| `scripts/postbuild.mjs` | CHANGE | Routes from `meta.ts`, writes `404.html`, runs the bundle budget |
| `scripts/route-pages.mjs` | CHANGE | Per-route `og:image`/alt, drops og width/height for non-default images, `noindex` for 404 |
| `scripts/seo-files.mjs` | KEEP | API unchanged; the path list grows |
| `scripts/vercel-emulator.mjs` | CHANGE | Serves `404.html` with status 404 when present |
| `scripts/check-no-admin.mjs`, `validate-content.mjs`, `site-url.mjs`, `preview-prod.mjs`, `og-card.html` | KEEP | `validate-content` picks up new rules through `validate.ts` |
| `scripts/readmes.mjs` | NEW | §E |
| `scripts/migrate-content-v2.mjs` | NEW, then REMOVE after it runs | §B |
| `scripts/check-bundle-size.mjs` | NEW | §G |
| `.github/workflows/readmes.yml` | NEW | §E.6 |
| `.github/workflows/ci.yml` | KEEP | The build stays offline; the budget runs inside `postbuild` |
| `docs/architecture.md`, `docs/deployment.md`, `docs/performance.md`, `Frontend/README.md` | CHANGE | Describe the new pages, README cache and Action (UNVERIFIED: how much of the docs still describes the removed backend) |

---

## B. Content schema changes

### B.1 Projects (`src/content/schema.ts`)

```ts
const slug = z.string().trim().min(3).max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase letters, digits and single dashes');
const optText = (max: number) => text(max).optional();          // blank is dropped by the admin, so min(1) holds
const repoRef = z.string().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, 'owner/repo');
const figure  = z.strictObject({ src: imageRef, alt: text(200), caption: optText(200) });

export const projectSchema = z.strictObject({
  id, slug,
  title: text(200),
  summary: text(160),                                   // NEW, required: card + meta description
  description: text(5000),                              // now the "Overview" section
  techStack: stringList, tags: stringList,
  imageUrl: imageRef,
  imageAlt: optText(200),                               // NEW
  githubUrl: httpUrl,
  demoUrl: httpUrl.nullish(),                           // CHANGED: was required
  featured: z.boolean().optional(),                     // NEW
  sortOrder: z.number().int().min(0).max(10000).optional(),
  status: z.enum(PROJECT_STATUSES).optional(),          // NEW: 'live' | 'completed' | 'in-progress' | 'archived'
  projectType: z.enum(PROJECT_TYPES).optional(),        // NEW: 'personal' | 'academic' | 'hackathon' | 'internship' | 'freelance' | 'open-source'
  role: optText(120),                                   // NEW
  period: optText(40),                                  // NEW, free text like timeline.date: "2025", "Mar – May 2025"
  teamSize: z.number().int().min(1).max(50).optional(), // NEW
  problem: optText(3000), approach: optText(5000),      // NEW
  architecture: figure.optional(),                      // NEW
  highlights: z.array(text(200)).max(8).optional(),     // NEW
  stackDetails: z.array(z.strictObject({ name: text(60), purpose: text(200) })).max(20).optional(),   // NEW
  metrics: z.array(z.strictObject({ value: text(30), label: text(60), context: optText(200) })).max(6).optional(), // NEW
  challenges: optText(3000), learnings: optText(3000),  // NEW
  screenshots: z.array(figure).max(12).optional(),      // NEW, alt is required (a11y)
  readme: z.union([z.literal(false),                    // NEW: false = off; omitted = derive from githubUrl
    z.strictObject({ repo: repoRef, path: optText(200), ref: optText(100) })]).optional(),
  imageOnRight: z.boolean().optional(),                 // DEPRECATED in Phase 1, REMOVED in Phase 4
  caseStudy: z.string().trim().max(20000).nullish(),    // DEPRECATED in Phase 1, REMOVED in Phase 4 (all null)
});
```

- **Cross-record rule** in `checkContent`: `slug` must be unique, reported like duplicate ids.
- **Image refs** that start with `/` must exist in `public/`, now including the nested ones.
- I chose `period` (free text) over the brief's `year`. It matches `timeline.date`, allows ranges and needs no sort key. Projects keep `sortOrder` for ordering.

### B.2 Achievements

```ts
export const achievementSchema = z.strictObject({
  id, title: text(200), date: isoDate, overview: text(5000),
  issuer: optText(100),                                 // NEW
  category: z.enum(ACHIEVEMENT_CATEGORIES),             // NEW, required: 'certification' | 'hackathon' | 'award' | 'other'
  credentialUrl: imageRef.optional(),                   // RENAMED from `certificate`; '' legacy dropped; may be a /path PDF
  credentialId: optText(100),                           // NEW, e.g. NPTEL roll no.
  image: imageRef.optional(),                           // NEW thumbnail, /achievement_images/*.webp
  featured: z.boolean().optional(),                     // NEW, UI shows at most 3
});
```
Timeline: no schema change. "Current" is derived (§3).

### B.3 Migration: `scripts/migrate-content-v2.mjs` (one-off, idempotent)

- Reads the JSON, applies the rules below, writes it back with the same `serialize()` (2-space JSON plus newline), and prints a review checklist.
- Re-running is a no-op: existing `slug`/`summary` are never overwritten.
- It runs in Phase 1 together with the schema change, because `strictObject` rejects unknown keys.

**Projects**
- `slug` = `uniqueSlug(slugify(title))`. Rules: NFKD, strip diacritics, `+`→`plus`, `&`→`and`, non-alphanumerics → `-`, collapse and trim, cut to ≤ 60 chars at a dash, `-2` suffix on collision.
- `--slugs` overrides let you pick short slugs **before the first commit**. After that they are stable: nothing rewrites an existing slug, and the admin locks it (§C).
- `summary` = first sentence of `description`, ≤ 160 chars at a word boundary. Treat it as a draft and rewrite it by hand.
- `readme` = `false` for Binge+, Contact Manager and Tic-Tac-Toe (§2.4). Omitted (auto) for the others.
- `demoUrl` and `caseStudy` are kept. `imageOnRight` is kept until Phase 4.

| Title | Generated slug | Suggested override |
|---|---|---|
| Binge+ – Movie & Web Series Explorer | `binge-plus-movie-and-web-series-explorer` | `binge-plus` |
| Car Price Prediction Web App | `car-price-prediction-web-app` | `car-price-predictor` |
| Contact Manager Streamlit App | `contact-manager-streamlit-app` | `contact-manager` |
| Movie Buddy – Recommendation Engine | `movie-buddy-recommendation-engine` | `movie-buddy` |
| Tic-Tac-Toe Game with AI | `tic-tac-toe-game-with-ai` | `tic-tac-toe-ai` |

**Achievements**
- `certificate` → `credentialUrl`, dropping `""`.
- `issuer` and `category` come from the title. The " – Issuer" suffix is removed from the title **only** when it is a known issuer (Internshala, NPTEL).
- `featured` stays unset.

| Current title | issuer | category | Title after |
|---|---|---|---|
| Web Development Training – Internshala | Internshala | certification | Web Development Training |
| Getting Started with Competitive Programming – NPTEL | NPTEL | certification | Getting Started with Competitive Programming |
| Data Analytics with Python – NPTEL (Certified by IIT Faculty) | NPTEL | certification | Data Analytics with Python |
| AI: Search Methods for Problem Solving – NPTEL | NPTEL | certification | AI: Search Methods for Problem Solving |
| Python for Data Science – NPTEL (Top 5% Toppers) | NPTEL | certification | Python for Data Science (Top 5%) |
| Machine Learning – Internshala Certification | Internshala | certification | Machine Learning |
| Programming with Python – Internshala Certification | Internshala | certification | Programming with Python |
| Top Performer – Internship & Job Preparation Training | — (UNVERIFIED issuer) | award | unchanged |
| Inter-Zonal Captain – Netball (Delhi) | — | other | unchanged |
| CBSE State Championship – Badminton (2019) | CBSE | other | unchanged |

### B.4 Content you must write by hand

- **Per project:** rewrite the draft `summary`; fill `role`, `period`, `teamSize`, `status`, `projectType`; write `problem` (2–4 sentences), `approach` (1–3 paragraphs), 3–6 `highlights`, `stackDetails` (a "used for" line per important tech), `challenges` and `learnings`; add 2–4 `screenshots` with alt text and an optional `architecture` diagram (Movie Buddy's README already describes the pipeline).
- **Metrics** (1–4 per project), for example Car Price: R² 0.91 (CatBoost), about 15,000 rows, 6 models compared (all from its README); Movie Buddy: 4,800 movies from the TMDB 5000 dataset (UNVERIFIED count after cleaning).
- **Fix content clashes:**
  - Binge+: MongoDB vs Postgres/Prisma, the "MERN" tag, the "Postgress" typo.
  - Contact Manager: PyQt5 vs Streamlit.
  - Car Price: "accuracy" → R².
  - Decide `status`/`demoUrl` for the two demos that timed out.
- **Achievements:** pick ≤ 3 `featured`, check `issuer` and `category`, export thumbnails (7 have credentials), add `credentialId` where the certificate has one.
- **On GitHub (optional, improves READMEs):**
  - A product README for Binge+.
  - Screenshots in the Car Price and Movie Buddy READMEs.
  - Replace the `<repo-link>` placeholders.

---

## C. Admin impact

- **`ProjectModal.tsx`** (503 lines) becomes a tabbed form:
  - **Card:** title, slug, summary (with a 160-character counter), image + alt, tags, techStack, GitHub, demo, featured, order.
  - **Case study:** role, period, team, status, type, problem, approach, architecture figure, highlights, stack table, metrics, challenges, learnings.
  - **Media:** screenshots.
  - **README:** Auto / Custom repo (+ path, ref) / Off. It also shows the cache status read from `src/generated/readmes/<slug>.json`: fetched date, size, status. A "how to refresh" hint points to `npm run readmes` or the Action's "Run workflow" button.
  - Arrays of objects use a new generic `RowListEditor` (add, remove, move up/down).
  - The `imageOnRight` checkbox and the `caseStudy` textarea are removed in Phase 4.
  - Client validation stays minimal (required fields and URL shape). The authoritative errors already come from the server's zod `preview` response (`PreviewResponse.errors`).
- **Slugs:**
  - On create, the slug is auto-filled from the title as you type, until you edit it yourself.
  - On update it is **read-only**, with an "Unlock" toggle and a warning: "changing the slug breaks shared links; the old URL will 404". Optionally, unlocking could also append a `vercel.json` redirect, but that is out of scope.
  - Uniqueness is checked client-side against the loaded list for instant feedback, and enforced server-side by `checkContent` (the duplicate-slug error blocks the publish).
- **`ProjectsTable.tsx`:** drop "Layout". Add Slug, Status, ★ Featured and README (✓, — or off). Search also matches `summary`.
- **`AchievementModal.tsx`:**
  - `certificate` → "Credential URL".
  - New: issuer, category `<select>`, credential ID, featured.
  - A thumbnail upload uses the existing upload flow with `dir: 'achievement_images'`.
  - Keeping the `""` legacy branch (`AchievementModal.tsx:105-107`) is no longer needed after migration.
- **`AchievementsTable.tsx`:** add Category, Issuer and ★ columns. The "with certificate" stat becomes "with credential".
- **Server:**
  - `upload.ts` accepts `dir` (allowlist).
  - `publish.ts` commits every new or changed image returned by `imageRefsOf()`, including screenshots.
  - `content-store.normalizeItem` drops blank optional fields and fills `slug` on create.
- **Preview (cheap):** a "Preview" tab in `ProjectModal` renders the public `<ProjectView project={formToProject(form)} readme={cache} />`. `ProjectPage` is split into a route wrapper plus a pure `ProjectView`, so the admin preview needs no cross-tab state. The admin chunk imports a public component, which is the safe direction, so `check-no-admin` is unaffected.
- **Scheduled README commits land on `main`.** Your local `main` will then be behind, and the admin preflight refuses to publish until you pull (`publish.ts:322-325`; the admin already has a pull action). Document this in the README tab hint.

---

## D. Routing and deploy

**react-router (`App.tsx`)**
- Routes: `/` → `Home`, `/projects/:slug` → `ProjectPage`, dev-only admin unchanged, `*` → `NotFound`.
- `/about`, `/projects`, `/info`, `/status` and `/contact` become `<Navigate replace>` to the same targets as the `vercel.json` redirects, for dev parity.
- `BrowserRouter` stays. Scroll restoration on back/forward is a 20-line addition to `ScrollToTop`: save `scrollY` per `location.key` in `sessionStorage`, and on `navigationType === 'POP'` restore it instead of calling `scrollTo(0,0)`. Moving to `createBrowserRouter` just for `<ScrollRestoration>` is not worth it.

**`vercel.json`**
```jsonc
"redirects": [
  { "source": "/contact",  "destination": "/#contact",  "permanent": true },
  { "source": "/status",   "destination": "/",          "permanent": true },
  { "source": "/about",    "destination": "/#about",    "permanent": true },
  { "source": "/projects", "destination": "/#projects", "permanent": true },
  { "source": "/info",     "destination": "/",          "permanent": true }
],
"rewrites": [
  { "source": "/projects/:slug", "destination": "/projects/:slug/index.html" }
]
```
- Unknown slugs: the rewrite target doesn't exist → 404. `postbuild` writes `dist/404.html` (a copy of `index.html` with `<meta name="robots" content="noindex">` and the title "Not found"), so Vercel serves the SPA, which renders `NotFound`. Vercel serving a root `404.html` for this static output is **UNVERIFIED**: check it on the first preview deployment.
- Trailing-slash variants (`/about/`): **UNVERIFIED** whether Vercel's `source` matches them. Test on preview, and add `/about/` sources if not.

**CSP**
- `img-src 'self' data: https:` already covers `raw.githubusercontent.com`, `user-images.githubusercontent.com`, `github.com/user-attachments`, `private-user-images.githubusercontent.com` and badges (`img.shields.io`). **No change is needed for READMEs.**
- Optional tightening later: the build knows every README image host, so it could list them explicitly.
- `frame-src` → `'none'` in Phase 5, when the Drive iframe goes away.
- `connect-src 'self'` stays: README chunks are same-origin JS.
- No other changes.

**Static HTML and sitemap**
- `postbuild` builds `routes = routeMeta(projects)`: `/` from `pages.json`, plus one route per project.
- It writes `dist/index.html`, `dist/projects/<slug>/index.html` and `dist/404.html`. `/about`, `/projects` and `/info` are no longer generated.
- `sitemap.xml` lists `/` plus the project URLs.
- `check-no-admin` still runs last and must still pass. Nothing in this plan adds admin markers to public code; the admin imports public code, never the reverse.

---

## E. README pipeline

### E.1 Build-time vs runtime

| | Runtime (browser fetches GitHub) | **Build-time (chosen)** |
|---|---|---|
| Client JS | Parser + sanitizer + highlighter, roughly 40–60 kB gzip (marked + DOMPurify + highlight.js subset; estimate) | **0 kB**: pre-sanitised HTML string |
| CSP | `connect-src` must add `api.github.com` / `raw.githubusercontent.com` | unchanged |
| Rate limits | 60 req/h per visitor IP unauthenticated. Shared NATs and offices can hit it | 1 request per project per refresh, with ETag → 304 (free) |
| SEO and first paint | Content appears after JS + GitHub round-trip; layout shift | In the page chunk, no extra origin. Cache files are reviewable in git |
| Failure mode | GitHub outage = empty section for visitors | GitHub outage = the last committed copy keeps serving |
| Freshness | Always current | Up to 1 week behind (scheduled), or instant on manual run |

Build-time wins on every axis except freshness, and READMEs of finished portfolio projects change rarely.

### E.2 Where fetching happens

- `npm run readmes` (local) and the scheduled Action fetch and **commit** `src/generated/readmes/*.json`. The Vercel/CI build only **reads** the cache.
- So "build-time network failure" cannot happen in the deploy build. In the fetch step it is handled per project:
  - **Network error, timeout, 5xx, or rate limit (403 with `x-ratelimit-remaining: 0`):** keep the existing cache file untouched, log a warning (a `::warning::` annotation in the Action), exit 0.
  - **404** (README missing, or the repo is private or deleted; GitHub returns 404 for private repos without auth): write `{status:'not-found', html:null}`, so a repo made private stops showing on the site.
  - **`readme: false`, a profile URL, or a single-file `blob/` URL without an explicit `readme` source:** `{status:'skipped', reason}`.
  - **Raw markdown > 100 kB or rendered HTML > 150 kB:** `{status:'too-large'}`. The section shows "This README is too large to show here — read it on GitHub ↗". Today's largest is 9.7 kB.
  - **Non-markdown README** (`.rst`, `.txt`): `skipped`.
  - **Orphan cache files** (a slug was renamed or deleted): removed.
  - Every file is written atomically, one at a time, so a crash never leaves a half-written cache.

### E.3 Fetch

- `resolveReadmeSource(project)`:
  - explicit `readme.repo/path/ref` wins
  - else `githubUrl` matching `github.com/<owner>/<repo>` → repo root README
  - `/tree/<ref>/<dir>` → README in `<dir>` at `<ref>`
  - `/blob/...` (a file) or a one-segment profile URL → skipped
- Request: `GET https://api.github.com/repos/{o}/{r}/readme[/{dir}][?ref=]` with `Accept: application/vnd.github+json`. One call returns base64 content, `sha`, `path`, `html_url` and `download_url`.
  - Headers: `If-None-Match: <etag from cache>`, and `Authorization: Bearer $GITHUB_TOKEN` when set (the Action sets it; locally it is optional, since 5 calls are well under 60/h).
  - `AbortSignal.timeout(10_000)`, 2 retries with backoff for network errors and 5xx.
  - The ref for URL rewriting = explicit `ref` or the repo's `default_branch` (one extra `GET /repos/{o}/{r}`, also ETag-cached).
- Cache file fields: `$generated` ("do not edit" marker), `slug`, `status`, `source` (owner, repo, ref, path, htmlUrl), `sha`, `etag`, `fetchedAt`, `html`, `headings[]` (id, text, depth), `textLength`.

### E.4 Render: `src/content/readme/render.ts` (pure; unit-tested with fixtures)

```
remark-parse → remark-gfm → remark-rehype({ allowDangerousHtml: true }) → rehype-raw
  → rewriteUrls (own plugin)        relative img/src/srcset → https://raw.githubusercontent.com/{o}/{r}/{ref}/{dir}/{path}
                                    relative a[href]        → https://github.com/{o}/{r}/blob/{ref}/{dir}/{path}
                                    '#x'                    → '#readme-x';  '//host' → 'https://host'
                                    external links          → target=_blank rel="noopener noreferrer"
                                    img                     → loading=lazy decoding=async referrerpolicy=no-referrer
  → tidy (own plugin)               drop a leading h1 equal to the repo or project name; demote headings so
                                    h1→h3, h2→h4 … (cap h6), under the page's h2 "From the repository"
  → rehype-slug                     heading ids
  → rehype-sanitize(schema)         GitHub-style defaultSchema with clobberPrefix 'readme-' (prevents README
                                    "## Features" from taking the page's #features / section ids);
                                    allow img width/height/align, p/div align, code.className=language-*;
                                    no style, script, iframe, form, svg, on* attributes; protocols http/https/mailto only
  → rehype-highlight                hljs-* classes (CSS-only theme, no inline styles, so CSP stays simple)
  → rehype-stringify
```
- Highlighting runs **after** sanitising, so its trusted output is not stripped. The input that reaches it is already clean.
- Relative raw-HTML images (for example `<p align="center"><img src="./docs/x.png">`) are rewritten too, because `rehype-raw` turns them into AST nodes first. This, plus the CodSoft README being raw HTML, is why I chose unified over `marked`.
- GitHub redirects `/blob/` links that point at directories to `/tree/` (UNVERIFIED; one test link on preview).
- The client renders `<div className="readme" dangerouslySetInnerHTML={{ __html: cache.html }} />`. The HTML is only ever produced by our build from our pipeline; there is no runtime path from GitHub to the DOM.

### E.5 Dependencies (all `devDependencies`, so 0 bytes in the client bundle)

| Package | Why |
|---|---|
| `unified` | Pipeline runner |
| `remark-parse`, `remark-gfm` | Markdown + GitHub tables, task lists, autolinks, strikethrough |
| `remark-rehype`, `rehype-raw` | To HTML AST, *including* raw HTML in READMEs (CodSoft is raw HTML) |
| `rehype-sanitize` | XSS-safe allowlist, with GitHub's own schema as the base |
| `rehype-slug` | Heading ids for the README's own TOC links (Movie Buddy) |
| `rehype-highlight` | Build-time syntax highlighting with classes (lowlight "common" languages) |
| `rehype-stringify` | HTML out |
| `unist-util-visit` | Tree walk for the two small own plugins (already transitive; declared explicitly) |

Rejected alternatives:
- **GitHub's pre-rendered HTML** (`Accept: application/vnd.github.html`). Tested: it returns undocumented markup (octicon SVGs, a `data-snippet-clipboard-copy-content` copy of every code block, `pl-*` classes, `user-content-` ids with bare `#` hrefs). It still needs parse + sanitise + rewrite, so it saves only 4 packages and ties the output to GitHub internals.
- **`marked` + `sanitize-html`:** cannot rewrite URLs inside raw HTML without a second parser.

Bundle impact:
- The client only adds `loadReadme(slug)` (a few hundred bytes) and the `.readme` CSS (about 1.5–2.5 kB gzip including the hljs theme).
- The guard: `check-bundle-size.mjs` fails the build if any chunk contains `micromark`, `hast-util` or `rehype` identifiers. Cheap, and it catches an accidental import of `render.ts` from UI code.

### E.6 Refresh: scheduled GitHub Action (chosen)

`.github/workflows/readmes.yml`:
- Triggers: `schedule: '17 3 * * 1'` (weekly) and `workflow_dispatch` (a "Run workflow" button, or `gh workflow run readmes.yml` for an instant refresh).
- `permissions: contents: write` and `concurrency: readmes`.
- Steps: `npm ci` → `npm run readmes` (with `GITHUB_TOKEN`) → `validate-content` + README tests + `npm run build` → if `src/generated/readmes` changed, commit `chore(readmes): refresh cached READMEs` as `github-actions[bot]` and push.
- The job runs its own checks because **pushes made with `GITHUB_TOKEN` do not trigger the CI workflow**.
- The push to `main` triggers Vercel's Git deploy. `main` has no protection or rulesets (checked).
- Whether Vercel deploys commits authored by `github-actions[bot]` is **UNVERIFIED**. The repo is public, which usually means yes. If not, add a final step that `curl`s a Vercel Deploy Hook stored in `secrets.VERCEL_DEPLOY_HOOK`.

Why this and not the alternatives:
- **Vercel Deploy Hook on a cron.** This would mean fetching inside the Vercel build. Builds become non-reproducible (deployed HTML ≠ git), and the fallback copy would have to live somewhere (the Vercel build cache is not guaranteed). An outage would silently serve stale output with no record. Vercel Cron also invokes functions, not deploy hooks, so a GitHub Action would be needed to call the hook anyway.
- **Admin "Refresh READMEs" button.** It only works when you remember to run the dev server, and it needs a new multi-file publish endpoint (the publish flow is built around one content file per commit). The script is reusable, so the button can come later at low cost (Phase 6), calling `scripts/readmes.mjs` and then `commitAndPush` with the changed paths.

---

## F. UX details

1. **Header and mobile nav.**
   - The header stays visible on every page (the hide-on-scroll-down logic in `Navbar.tsx` is removed, so the sticky offset is constant).
   - Height `h-14` (56 px) on mobile and `h-16` on desktop, exposed as `--header-h`.
   - Left: logo (→ `#top`, or `/` from a project page). Right: `<nav aria-label="Sections"><ul>` with Skills · About · Projects · Contact, plus a "Resume ↓" button on desktop.
   - **Mobile: the same `<ul>` scrolls horizontally** (`overflow-x-auto`, `snap-x`, edge fade mask). The four labels are about 300 px at `text-sm`, so they fit at 360 px without scrolling.
   - The active tab is scrolled into view with `scrollIntoView({ inline: 'nearest', block: 'nearest' })`.
   - Hamburger vs tabs: tabs keep scroll-spy visible on mobile and remove the dialog, focus trap, overlay and body-scroll lock (`MobileMenu`, about 90 lines).
   - On `/projects/:slug` the tabs link to `/#section`, and "Projects" is styled as the current context.
2. **Scroll-spy (`useScrollSpy(ids)`).**
   - One `IntersectionObserver` with `rootMargin: -(header + 8)px 0px -55% 0px` and `threshold: 0`.
   - The active tab is the first id, in DOM order, that is intersecting the "reading band". It keeps the last value between sections.
   - The footer is short and may never reach the band, so a sentinel `<div>` at the end of the footer forces `contact` when it intersects.
   - Tabs get `aria-current="location"`, not `"page"`. No state updates on scroll frames.
   - **Tab click:** `preventDefault` → `target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })` → `history.replaceState(null, '', '#id')` (shareable URL, no back-button entries) → `heading.focus({ preventScroll: true })` (the h2 has `tabIndex=-1`).
   - Raw `history` is used so `ScrollToTop` doesn't also jump instantly.
3. **Deep links and sticky overlap.**
   - `html { scroll-padding-top: calc(var(--header-h) + 8px) }` covers browser-native fragment jumps and `scrollIntoView`. `Section` adds `scroll-mt-[...]` as a fallback for nested scroll containers.
   - On first load at `/#projects`, `ScrollToTop` (already in `App.tsx`) calls `scrollIntoView()` instantly. Content is synchronous (`useContent`), so the target exists.
   - Layout shift above the target is prevented by explicit `width`/`height` on every image and the fixed-height tech cards.
   - Focus is **not** moved on initial load; it is only moved after a user action.
4. **Animation budget.**
   - `<MotionConfig reducedMotion="user">` at the root.
   - Each `<Section>` fades and rises (16 px, 300 ms) **once** on enter (`viewport: { once: true, amount: 0.15 }`). Items inside stagger at ≤ 50 ms, capped at 6 items.
   - **Removed:** infinite particles (they go with the page heroes), the footer heart pulse, per-scroll timeline state, `once:false` re-animation in `TimelineCard`, and `ProjectCard`'s mouse-driven 3D springs.
   - **Kept:** hero typewriter (caret static under reduced motion), tech carousel (paused under reduced motion and with a visible pause button).
   - **LCP:** the hero h1 currently starts at `opacity: 0` (`Hero.tsx:63-66`), and `docs/performance.md` names "the entrance animation itself" as the remaining LCP cost. Animate only `y` on the h1, or render it static.
5. **Images.** Everything below the fold gets `loading="lazy" decoding="async"` with intrinsic `width`/`height`. The project-page cover image is `eager` + `fetchpriority="high"`. README images are made lazy at build time. New uploads should be WebP (`upload.ts` already accepts WebP).
6. **Accessibility.**
   - Landmarks: `header` › `nav[aria-label=Sections]`, one `main#main-content`, `section[aria-labelledby]` per section, `footer` (contact).
   - One h1 per page: the hero name on `/`, the project title on project pages. h2 = section, h3 = Timeline/Achievements and project subsections.
   - The skip link is kept (`Navbar.tsx:213-218`).
   - Filter chips are `role="group"` with `aria-pressed` buttons and a polite live region for the result count.
   - The lightbox reuses `useFocusTrap` and `useEscapeKey`.
   - `alt` is required for screenshots and architecture images (schema).
   - The README `<details>` summary includes the repo name.
   - Fix the invalid `<p><div>` in the footer.
7. **Theme.** Dark only today, and this plan keeps it dark only (J11). New components use a few CSS variables (`--surface`, `--muted`, `--accent`) in `index.css`, so a light theme would be cheap later.

---

## G. Performance budget

| Asset | Today (measured 2026-11-30) | Expected after | Notes |
|---|---|---|---|
| Main JS | 532.86 kB / **170.23 kB gzip** | about 520–540 kB / **165–173 kB gzip** (estimate) | About −8 to −12 kB gzip from removing 3 pages, 3 heroes, Features/FuturePlans, the ProjectDetails trio, CertificateModal, MobileMenu and the 3D card. About +8 to +12 kB gzip from ProjectPage + 8 sub-components, the nav/scroll-spy, lightbox, chips and the metadata module |
| CSS | 68.11 kB / 11.24 kB gzip | +1.5 to 2.5 kB gzip | README prose + hljs theme |
| README chunk (lazy, per project) | — | about 1–5 kB gzip (Movie Buddy is the largest, about 14 kB HTML; estimate) | Loaded on project-page mount. The section is below the fold and collapsed |
| Admin chunk | not emitted in prod | unchanged | `check-no-admin` |

**What is code-split:**
- **The README HTML, per project**, via `import.meta.glob('../../generated/readmes/*.json')`. Vite emits one hashed chunk per file.
- The **admin** (unchanged).
- **`ProjectPage` stays in the main chunk.** `App.tsx:10-12` records that splitting the small public pages added a chunk request to every landing page (measured LCP +0.5 s), and a project page is often a direct landing (shared link). If `ProjectPage` grows past about 15 kB gzip, split it and have `route-pages` inject `<link rel="modulepreload">` for its chunk, using `build.manifest`.

**Budget enforcement:** `scripts/check-bundle-size.mjs` runs in `postbuild`.
- Main JS above 180 kB gzip → fail. Above 175 → warn.
- Any README chunk above 60 kB gzip → fail.
- Any chunk containing markdown or sanitizer identifiers → fail.

**Optional larger win (not in scope):** switching every `motion.*` to `m.*` + `LazyMotion` (domAnimation). The vendor docs claim the initial framer-motion cost drops from about 34 kB to about 5 kB, but I have not measured it here (UNVERIFIED). It touches every component (J15).

---

## H. Tests

**Existing tests that break or must change**

| Test | Why | Change |
|---|---|---|
| `scripts/vercel-emulator.test.mjs` "serves each prebuilt route directly" | Fixtures `about/projects/info` | Fixture `projects/car-price-predictor/index.html`; assert `/projects/car-price-predictor` → 200 |
| … "redirects the removed /contact and /status pages" | `/status` → `/info` | `/status` → `/`; add `/about`, `/projects`, `/info` (308 + Location) |
| … "returns a real 404 for everything else" | `/projects/unknown` | Still 404; also assert the body is `404.html` when present |
| `scripts/route-pages.test.mjs` | Reads the real `pages.json` `/projects`; expects 4 files | Fixture routes incl. a project; assert `og:image` per route, og width/height removed, `noindex` on 404 |
| `scripts/seo-files.test.mjs` | Route list | Update the expected list (API unchanged) |
| `scripts/validate-content.test.mjs` | Fixtures carry `imageOnRight`, `caseStudy`, `certificate` | New fixtures. New cases: bad and duplicate slug, missing nested screenshot file, `summary` > 160, `readme` shape |
| `src/content/sort.test.ts` | Fixtures | Featured-first project order |
| `admin-server/content-store.test.ts`, `diff.test.ts` | Fixtures | Blank optional fields dropped; slug fill on create; nested diff |
| `admin-server/upload.test.ts`, `publish.test.ts` | Fixed dir; flat image fields | `dir` allowlist and rejection; screenshots committed with the record |
| `src/ui/hooks/useContent.test.ts` | — | Add `useProject(slug)` |

**New tests**
- `readme/render.test.ts`: relative md and raw-HTML image/link rewriting; `#anchor` → `#readme-anchor` and id clobbering (a README "Features" must not produce `id="features"`); heading demotion and leading-h1 removal; `hljs-` classes present; an XSS fixture set (`<script>`, `onerror`, `javascript:`/`data:` links, `<iframe>`, `<svg><script>`, `style`) produces none of them; the size limit gives `too-large`; the AI_Projects case (`# AI_Projects`) gives text length < 200, so the section is hidden.
- `readme/source.test.ts`: repo, tree, blob and profile URLs; explicit override; `false`.
- `scripts/readmes.test.mjs` with a mocked `fetch`: 200 writes; 304 keeps; 404 writes `not-found`; timeout, 5xx or rate limit keep the old file and exit 0; orphan removal; atomic write.
- `ProjectPage.test.tsx`: a full fixture renders every section; a **minimal** fixture renders no h2 without content (assert each h2's section has text); "On this page" matches the rendered sections; prev/next at the ends; unknown slug gives NotFound; the README is collapsed or open according to the rule.
- `useScrollSpy.test.tsx` (IO mock in `setup.ts`): the active id follows the intersections, the footer sentinel gives `contact`, and there is no update when nothing changes.
- `Navbar.test.tsx`: a click calls `scrollIntoView` with `smooth` (or `auto` under reduced motion), calls `replaceState`, focuses the heading, and sets `aria-current="location"`.
- `Home.test.tsx`: sections render in `SECTIONS` order with ids; a deep link `/#projects` calls `scrollIntoView` once on mount.
- `AchievementGrid.test.tsx`: chip counts, empty categories hidden, ≤ 3 featured pinned, credential links have `rel="noopener noreferrer"`, **no iframe**.
- `Timeline.test.tsx`: chips filter; the "Now" marker appears for "2023 - 2027 (Expected)".
- `migrate-content-v2.test.mjs`: slugify cases (the `+`, `&` and dash titles above); idempotent on a second run; overrides; collisions get `-2`.
- `check-bundle-size.test.mjs`: thresholds and the forbidden-identifier scan.
- `check-no-admin` keeps passing because CI runs `npm run build` (unchanged).

---

## I. Implementation phases

Each phase is its own PR off `main`, leaves the site working, and passes lint + test + build.

| # | Phase | Contents | Size | Risk |
|---|---|---|---|---|
| 1 | **Schema v2 + migration + admin fields** | `schema.ts` (new fields optional; `imageOnRight`/`caseStudy` deprecated but allowed), `enums.ts`, `slug.ts`, `validate.ts` (`imageRefsOf`, slug uniqueness), migration run + committed JSON, admin modal tabs, `RowListEditor`, tables, upload `dir`, publish nested images. **No public UI change** | L | Medium: `strictObject` plus migration must land together; admin form regressions (covered by existing publish tests) |
| 2 | **Project pages + SEO + budget** | `ProjectView`/`ProjectPage` with curated sections, `RichText`, `ImageLightbox`, `meta.ts`, `usePageMeta` v2, route-pages per project, `404.html`, sitemap, `/projects/:slug` rewrite, emulator update, `check-bundle-size`. The existing `/projects` list gets a "Read the case study →" link per project, so pages are reachable before the redesign | M | Medium: Vercel `404.html` and rewrite behaviour (verify on a preview deploy) |
| 3 | **README pipeline** | `readme/source.ts`, `render.ts`, `scripts/readmes.mjs`, the first committed cache, `ReadmeSection` (lazy glob), `.readme` CSS, `readmes.yml` Action | M | Medium (security): the sanitiser schema has to be right (fixture tests). Whether Vercel deploys bot commits is UNVERIFIED |
| 4 | **Single-page home + nav** | `Section`, `SECTIONS`, `ProjectsSection` + new `ProjectCard`, Navbar rewrite, `useScrollSpy`, scroll restoration, `MotionConfig`, footer rework, hero links/LCP, remove About/Projects/Info pages and components, redirects, `pages.json` trim, remove `imageOnRight`/`caseStudy` from schema and data | L | Medium-high: biggest visual change. Scroll-spy edge cases. Old `/projects#uuid` fragments lost. Search engines must re-crawl (308s handle it) |
| 5 | **Timeline + Achievements** | §3 Option A, §4 Option 1, `FilterChips`, achievement schema `category`/`issuer`/`credentialUrl` made live in the UI, thumbnails as you add them, CSP `frame-src 'none'`, delete `CertificateModal` | M | Low-medium: needs your category and featured choices. Losing the inline Drive preview is a deliberate trade |
| 6 | **Polish (optional)** | Admin "Refresh READMEs" button, JSON-LD per project, `LazyMotion` migration, explicit `img-src` host list, docs update | S–M | Low |

The order puts the riskiest *data* change first, while there is no UI depending on it. Project pages ship before the home rewrite, so there is never a period when projects have no detail view.

---

## J. Open questions (each with my recommendation)

1. **Projects before Skills?** Recruiters skim projects first, and the skills carousel has low information density. → **Yes:** Hero → Projects → Skills → About → Contact. It is one array either way.
2. **Header auto-hide on scroll?** → **No.** Always visible and compact. A fixed offset makes scroll-spy and anchors predictable.
3. **Mobile: scrollable tabs or hamburger?** → **Tabs**: 4 labels fit at 360 px, and the current section stays visible.
4. **Should Vercel builds also fetch READMEs** (best-effort, with cache fallback)? → **No.** Deployed output = git. Use `gh workflow run readmes.yml` when you want an instant refresh.
5. **Binge+:** `githubUrl` is the `binge-plus` account, and `BINGE-PLUS`'s README is an infra setup guide. → `readme: false` and keep linking the account (label it "GitHub (5 repos)"), until you write a product README in `BINGE-PLUS`. Then set `readme: { repo: "binge-plus/BINGE-PLUS" }`.
6. **Contact Manager and Tic-Tac-Toe** link to single files in grab-bag repos with no relevant README. → `readme: false`. Consider marking both `projectType: 'internship'`/`'personal'` with no case-study fields, or dropping the weakest one. Fewer, deeper projects read better.
7. **Achievement categories for the sports items** (netball captain, badminton). → `other`, not featured. Keep them; they show leadership.
8. **Hackathons in both Timeline and Achievements?** → Participation stays in the **Timeline** only. Use the Achievements `hackathon` category only for results (for example the SIH top-25 selection, if it has a certificate).
9. **Drop the Drive iframe** for thumbnails + external link (enables `frame-src 'none'`)? → **Yes.** It needs 7 thumbnail exports from you.
10. **Lost `/projects#<uuid>` fragments** after the 308. → **Accept.** They only came from the old internal cards.
11. **Light theme?** → Not in this redesign. New components use CSS variables so it stays cheap later.
12. **Self-rated proficiency percentages and the auto-scrolling carousel in Skills.** Self-rated percentages tend to be read sceptically, and auto-motion needs a pause control. → Keep the data. Show the % only in the hover/focus state as today, and add a pause button. Consider a static grouped grid later.
13. **Demos that timed out** (Binge+ raw IP over http, Car Price on Render). → Set `status: 'archived'` for Binge+ (this hides "Live demo"). For Render, add a note "may take ~1 min to wake" in `summary`, or set `status: 'live'` after a manual check.
14. **`summary` length:** 160 chars (meta-description sized) or about 120 (2 lines on a card)? → 160 max in the schema; aim for about 120.
15. **`LazyMotion` refactor for bundle size?** → Yes, but as Phase 6, measured on its own.
16. **Projects `featured` semantics:** ordering + badge only, or limit the home grid to featured? → Ordering + badge. Show all while there are 6 or fewer.
17. **Per-project OG images:** screenshot (not 1.91:1) or generated cards (`scripts/og-card.html` already exists as a Playwright template)? → Screenshots now. Generated cards would need Playwright in CI; skip.
18. **Delete `scripts/migrate-content-v2.mjs` after Phase 1?** → Yes, in Phase 4, once its output is committed and reviewed. Git history keeps it.
