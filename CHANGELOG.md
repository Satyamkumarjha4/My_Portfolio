# Changelog

## v3: the transit map (2026-12)

A redesign of the whole site around one idea: a career as a transit map. Released from the `3.0`
branch; `v2-final` marks the last v2 commit on `main`.

### The home page

- **Hero**: full-screen, with a status line, the name, a headline and an intro, and a stack of photos
  (any number, the top three preloaded; WebP at 1200 and 600 wide).
- **My journey**: a transit-map timeline. A main line of one-off stops (hackathons, certificates,
  milestones), with branches for what has a duration (education, work, projects) and "Now" fixed to the
  month the content is true as of. Highlights or Everything; filters by kind; each stop opens a case file.
- **My toolkit**: skills by group, each counting the stops that used it; a skill opens a split view of
  those stops with category filters. No self-ratings.
- **The terminus**: the page lifts away (a dome and a glowing horizon line) from a footer with a photo
  card, "What I work on", email (with Copy), LinkedIn, GitHub, location, the résumé and the colophon.
- **Scrolling**: the hero and the journey glide to one another (600 ms); below that the page scrolls
  freely, eased by Lenis on a wheel or trackpad only (native on touch and with reduced motion). A
  floating Back to the top button. See [docs/v3/scroll.md](docs/v3/scroll.md).
- **Navigation**: a sticky top bar; on small screens a hamburger opens a menu over the page, which
  blurs and holds still behind it.

### Case files

- Every stop has a page: projects (`/projects/:slug`), companies and their case files
  (`/work/:company`, `/work/:company/:file`) and everything else (`/file/:slug`). Full-window sheets
  with a page flip, the project's README, screenshots (blurred where names or places were in frame),
  architecture diagrams, facts and links.
- Per-route HTML with its own title, description, canonical URL, share card (1200×630) and JSON-LD.

### Content and the admin

- New content model (`src/content/schema.ts`, zod): tiers, case statuses, periods, highlights, facts,
  links, case files, and `site.json` for the home page's words, photos, contact details and résumé.
- **The admin edits every field** (`/admin/edit/:name`), with forms made from the same schemas the build
  validates with: field-by-field problems, Publish only when valid, "View on the site".
- **Photos** uploaded in the admin are made into the site's WebP sizes on the server with all metadata
  (EXIF/GPS, XMP, IPTC, ICC) removed; the original is never written. Alt text required; reorder and
  delete (a removed photo's files are deleted in the same commit).
- **Résumé**: a link, or a PDF uploaded to a fixed `/resume.pdf` with its metadata removed and its text
  checked.
- **Content guard**: a fixed list of terms that must never be published, and phone numbers, refused on
  every save and in every build (content, `public/` and `dist/`). No phone field anywhere.
- Admin hardening: rate limits on uploads and publishes, errors without paths or stack traces, the
  request guard tested on every write route. Still local-only, never built, no login.

### Quality

- Accessibility: zero serious or critical axe violations on every kind of page, both themes, desktop
  and phone, menu open and closed; 44 px tap areas on phones; the pointer on everything clickable.
- Performance: Lighthouse mobile 91 to 95, desktop 100, CLS 0 (see the PR for the release numbers);
  the main bundle within its 180 kB gzip budget; Lenis loaded only where it runs.
- Tests: about 1,100 unit tests; Playwright projects for desktop, mobile (real touch through CDP) and
  the admin (on a throwaway copy of the repository). See [docs/v3/testing.md](docs/v3/testing.md).
- A favicon set and a web manifest; sitemap and robots for the production URL.

### Removed

- The v2 sections (About, Projects grid, Timeline, Achievements, Contact) and their routes; old URLs
  redirect to their v3 place (`vercel.json`).
