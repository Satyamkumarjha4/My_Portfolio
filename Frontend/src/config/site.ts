// Single source of truth for contact details, social links and the words of the home page.
// The words, the photos, the contact details and the résumé link live in src/content/site.json (one
// record, edited in the admin, checked by its schema in src/content/schema.ts); the name and the
// structured data's details stay here. The build scripts import it in Node too (the share cards, the
// structured data), so it reads no environment: the site URL is VITE_SITE_URL (vite.config.ts,
// src/ui/hooks/usePageMeta.ts).
import siteContent from "../content/site.json" with { type: "json" }
import type { SiteContent } from "../content/schema.ts"

// site.json's one record, without its id. What each field is for: siteSchema in schema.ts.
// - photos: the hero's stack, top first (public/photos/, 1200 and 600 wide, 15:16). Any number: one
//   is a plain photo, more make a stack, and a photo whose file is missing is left out.
// - terminus.photo: the photo behind the end card, its size and its half-size copy; `position` keeps
//   the subject in view above the panel; `edge` is the colour of its bottom edge, for the card below
//   it on phones.
// - statusLine, asOf, now: "Now" on the line (also read by now.ts, for the build).
// - footer: the line above the terminus card; the date is the month of the build.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const { id, ...json } = siteContent[0]
// Typed by the schema, not by the JSON: an optional field the JSON leaves out (footer.credit) is
// still there to read, as possibly undefined.
const content: Omit<SiteContent, "id"> = json

export const site = {
  name: "Satyam Kumar Jha",
  // The job title in the structured data (index.html's Person) and on the share images.
  shortTitle: "Software Developer",
  // Where the B.Tech is from (the structured data's alumniOf).
  alumniOf: { name: "Maharaja Agrasen Institute of Technology", alternateName: "MAIT" },
  ...content,
}
