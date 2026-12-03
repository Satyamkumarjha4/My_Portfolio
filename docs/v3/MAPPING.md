# v3 content: what the current schema does not hold

Phase 1 maps `docs/v3/content-v3.json` onto the existing schema (`Frontend/src/content/schema.ts`).
This file lists what was lost, flattened or decided by hand, so phase 2 can add it.
`content-v3.json` stays the source of truth.

## Projects

| Source field | Today | Phase 2 needs |
|---|---|---|
| `tier` (major / learning) | `featured: true` for major | a `tier` field |
| `kind` | dropped | field, if the UI needs it |
| `code` (P-xx), `opened` (file name shown) | dropped | fields |
| `statusText` and the status "Learning" | `active` → in-progress; `solved` and `learning` → completed | status values or a label |
| `period.start` / `end` / ongoing | `period.label` string only | structured dates |
| `shots` (captions; no image files yet) | dropped | screenshots need `src` and `alt`, so add images |
| `repoLabel`, `repoUrl` | `githubUrl` taken from `links` | README file label |
| `links[]` labels, such as "Live app (slow first load)" | `githubUrl` and `demoUrl` only | a list of labelled links |
| `facts` such as "my part" and "team" | `role` and `teamSize` only | a facts list |
| `learned` and `concepts` as separate things | both become `learnings` bullets | two fields |
| `graph` (nodes), `graphNote`, `system` | flattened to text under "## Architecture" inside `approach` | architecture graph structure |
| `numbers` | split by hand into `metrics` (Socra, MedPredict, Food) | keep the split, or store it in the source |
| `tagline` | used for both `summary` and `description` | a separate longer description, if wanted |
| demo videos | the source has none and the schema has no field | a `video` field when videos exist |

- Team size is unset for MedPredict AI and Binge+: both are team projects, but the source gives no number.
- Projects without their own cover use `public/project_images/placeholder.svg`, and share the default social card.

## Work (`work[]`)

Each company is one `WORK` timeline entry: company, period label, role, promotion (as text in `remarks`)
and one paragraph that lists the case-file titles.

Not held:
- `slug`, `mode`, structured `period` and `promotion`.
- All of `caseFiles[]`: `kind`, `status` (restricted), `id`, `code`, `when`, `tagline`, `tags`, `skills`,
  `stackList`, `topics`, `learned`, `decisions`, `flow`, `flowNote`, `links` (including the JyotiQ Google Play link).
  Only `title` is shown.

## Stops (`stops[]`)

6 events became `HACKATHON` entries, 9 certificate records and 2 sports records became achievements,
Class X and XII became education, and ION Group became an upcoming `WORK` entry.

Not held:
- `kind`, `label`, `future`, `highlight`, `status`, `id`, `when` (kept only as the date text).
- Event `skills`, most `tagline` and `problem` text, and `facts` such as result, built, level and zone.
- The `now` stop is not shown anywhere.
- Certificate links are in `credentialUrl`; the link labels are dropped.

## Education

`start` / `end` months and the structured `facts` are folded into the date text, description and remarks.
JEE preparation carries no details, as requested.

## Identity

Used: `name`, `shortTitle`, `bio`, `email`, `github`, `linkedin`.

Not held in a field: `roleLine`, `statusLine`, `location`, `terminus`, and `photos`
(`public/photos/satyam-1..3.jpg` are not in the repository yet).
`resumeUrl` is marked PENDING, so the current link is kept.

## Toolkit

The 8 groups are the skill categories. Order inside a group is lost (the site sorts by name).
No proficiency or description is set. Groq, pgvector and Playwright show a generic icon
because the icon set has none for them.

## Not mapped by design

`_readme`, `rules`, `dropped`.

## Decisions to check

- Certificates are dated from their `label`. One (`dsb`) has `date` 2026-11 but `label` Dec 2026; Dec 2026 is used.
- Smart India Hackathon 2024 and 2025 and Code Nakshatra 2026 have no day, so they start on the 1st of the month.
- Slugs follow the source (`binge`, `car`, `contact`, `movie`, `ttt`), so the old `/projects/...` URLs changed.

## Changes made after phase 1 (not in `content-v3.json`)

Carry these over if content is generated from the source file again.

- MedPredict AI and Food item detection have `readme: false`.
- The B.Tech date text is "2023 – 2027 (expected)", so the "Now" marker shows.
- The data science bootcamp certificate is dated 2026-12-03.
- The five old project slugs redirect to the new ones (`Frontend/vercel.json`).
- The hero shows `identity.roleLine` as a static line; the footer shows `identity.terminus.line`.
