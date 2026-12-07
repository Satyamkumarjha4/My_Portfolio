// Schemas for the content JSON files (they began as the retired Express API's schemas; see the
// v1-fullstack tag).
// Used at build time by scripts/validate-content.mjs, which Node runs directly, so keep
// this file to erasable TypeScript (no enums, no parameter properties) and use explicit
// ".ts" extensions on relative imports.
import { z } from 'zod';
import {
  ACHIEVEMENT_CATEGORIES,
  CASE_STATUSES,
  LINK_KINDS,
  PROJECT_STATUSES,
  PROJECT_TIERS,
  PROJECT_TYPES,
  TECH_CATEGORIES,
  TIMELINE_TYPES,
} from './enums.ts';
import { SLUG_MAX, SLUG_PATTERN } from './slug.ts';

// A value with no letter or digit in it (".", "-", "…", "—", " ") is a placeholder typed to make a
// field go away, and the site would show it. An optional field is left empty instead; a required
// one needs real words. The check runs before trimming and stops there, so "  " gets this message
// and an empty value gets "Required".
export const PLACEHOLDER_MESSAGE = 'Leave this empty instead of typing a placeholder.';
export const isPlaceholder = (v: string) => v !== '' && !/[\p{L}\p{N}]/u.test(v);
const words = () => z.string().refine((v) => !isPlaceholder(v), { message: PLACEHOLDER_MESSAGE, abort: true });

const text = (max: number) => words().trim().min(1).max(max);

const httpUrl = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Must be an http(s) URL');

// Images may be hosted in /public (relative path) or external (http/https).
const imageRef = z
  .string()
  .trim()
  .max(2048)
  .refine((v) => (v.startsWith('/') && !v.startsWith('//')) || httpUrl.safeParse(v).success, 'Must be an http(s) URL or a /path');

const stringList = z.array(text(60)).max(50);

// JSON has no date type, so dates are ISO strings: "2024-08-01" or "2024-08-01T00:00:00.000Z".
const isoDate = z.union([z.iso.datetime(), z.iso.date()]);

// Every content record carries a stable id (the React key, and the anchor for #id links).
const id = words().trim().min(1).max(100);

// Optional text: the admin drops blank values, so min(1) still holds when the key is present.
const optText = (max: number) => text(max).optional();

const slug = z.string().trim().min(3).max(SLUG_MAX).regex(SLUG_PATTERN, 'Use lowercase letters, digits and single dashes');

// "owner/repo" of the GitHub repository whose README a project page shows.
const repoRef = z.string().trim().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, 'Use owner/repo');

const figure = z.strictObject({ src: imageRef, alt: text(200), caption: optText(200) });
// A screenshot may be listed before its image exists; the page shows only those with a `src`.
const screenshot = z.strictObject({ src: imageRef.optional(), alt: text(200), caption: optText(200) });

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use YYYY-MM');
// `end: null` means still going.
const period = z
  .strictObject({ start: month, end: month.nullable() })
  .refine((p) => p.end === null || p.end >= p.start, 'end is before start');

const textList = (max: number, items = 20) => z.array(text(max)).max(items);
const facts = z.array(z.strictObject({ k: text(40), v: text(300) })).max(12);
const link = z.strictObject({ label: text(80), url: httpUrl, kind: z.enum(LINK_KINDS) });
// A line shown with the links that goes nowhere, such as a data source's required attribution.
const linkNote = z.strictObject({ label: text(200), kind: z.literal('note') });
const links = z.array(z.union([link, linkNote])).max(8);

// A graph of how the project works. With no edges the nodes are read as a straight line.
const architecture = z
  .strictObject({
    system: optText(1000),
    nodes: z.array(z.strictObject({ id: text(60), label: text(100) })).min(1).max(30),
    edges: z.array(z.strictObject({ from: text(60), to: text(60), label: optText(100) })).max(60).optional(),
    note: optText(1000),
  })
  .superRefine((a, ctx) => {
    const ids = new Set(a.nodes.map((n) => n.id));
    if (ids.size !== a.nodes.length) ctx.addIssue({ code: 'custom', path: ['nodes'], message: 'Node ids must be unique' });
    a.edges?.forEach((e, i) => {
      for (const end of ['from', 'to'] as const) {
        if (!ids.has(e[end])) ctx.addIssue({ code: 'custom', path: ['edges', i, end], message: `No node "${e[end]}"` });
      }
    });
  });

// Key order is the order records are written in. Keys that existed before schema v2 keep
// their relative order, so the v2 migration only adds lines to the JSON files.
const projectSchema = z.strictObject({
  id,
  slug,
  title: text(200),
  // Card / meta-description text. When absent, `description` truncated to 160 characters
  // at a word boundary is used instead (see summaryOf in derive.ts).
  summary: optText(160),
  description: text(5000),
  techStack: stringList,
  tags: stringList,
  imageUrl: imageRef,
  imageAlt: optText(200),
  // Absent = no repository link is shown.
  githubUrl: httpUrl.optional(),
  demoUrl: httpUrl.nullish(),
  featured: z.boolean().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  projectType: z.enum(PROJECT_TYPES).optional(),
  role: optText(120),
  period: period.optional(),
  periodLabel: optText(40), // overrides the text made from `period` (see periodText in derive.ts)
  teamSize: z.number().int().min(1).max(50).optional(),
  problem: optText(3000),
  approach: optText(5000),
  architectureImage: figure.optional(),
  highlights: z.array(text(200)).max(8).optional(),
  stackDetails: z.array(z.strictObject({ name: text(60), purpose: text(200) })).max(20).optional(),
  metrics: z.array(z.strictObject({ value: text(30), label: text(60), context: optText(200) })).max(6).optional(),
  challenges: optText(3000),
  learnings: optText(3000),
  screenshots: z.array(screenshot).max(12).optional(),
  // false = never show a README; omitted = derive the repo from githubUrl.
  readme: z.union([z.literal(false), z.strictObject({ repo: repoRef, path: optText(200), ref: optText(100) })]).optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  // --- v3 ---
  tier: z.enum(PROJECT_TIERS),
  caseStatus: z.enum(CASE_STATUSES), // `status` above is what the current UI shows
  code: optText(20), // "P-10"
  opened: optText(40), // the "opened" line of the case file
  repoLabel: optText(100), // heading of the README sheet
  architecture: architecture.optional(),
  // `learnings` above, when set, replaces the bullets made from these two.
  learned: textList(300).optional(),
  concepts: textList(300).optional(), // learning tier
  numbers: textList(400, 8).optional(), // results as written sentences; `metrics` are the cards
  facts: facts.optional(),
  // When present, the repo and live links must agree with githubUrl and demoUrl.
  links: links.optional(),
  video: z.strictObject({ youtubeId: z.string().regex(/^[A-Za-z0-9_-]{11}$/, 'Use the 11-character video id'), title: text(200) }).optional(),
});

const achievementSchema = z.strictObject({
  id,
  title: text(200),
  date: isoDate,
  overview: text(5000),
  issuer: optText(100),
  category: z.enum(ACHIEVEMENT_CATEGORIES),
  // Was `certificate`. A link to the credential, or a /path to a file in public/.
  credentialUrl: imageRef.optional(),
  credentialId: optText(100),
  image: imageRef.optional(), // thumbnail, e.g. /achievement_images/x.webp
  featured: z.boolean().optional(),
  // --- v3 ---
  slug: z.string().regex(SLUG_PATTERN).max(SLUG_MAX).optional(),
  highlight: z.boolean().optional(),
  future: z.boolean().optional(),
  start: month.optional(),
  end: month.nullish(),
  tagline: optText(300), // when absent: "issuer. overview"
  facts: facts.optional(), // when absent: issuer and month
  credentialLabel: optText(80),
});

const techStackSchema = z.strictObject({
  id,
  name: text(100),
  category: z.enum(TECH_CATEGORIES),
  proficiency: z.number().int().min(1).max(100).optional(),
  description: optText(1000),
  iconName: text(100),
  order: z.number().int().min(1).max(200).optional(), // position inside its category (v3)
});

const timelineSchema = z.strictObject({
  id,
  title: text(200),
  date: text(100), // free-text label shown in the UI, e.g. "2022 - 2026"
  description: text(5000),
  type: z.enum(TIMELINE_TYPES),
  remarks: words().trim().max(2000).nullish(),
  startDate: isoDate.nullish(), // sortable form of `date`
  // --- v3 ---
  slug: z.string().regex(SLUG_PATTERN).max(SLUG_MAX).optional(), // a WORK entry's slug matches work.json
  highlight: z.boolean().optional(),
  future: z.boolean().optional(),
  // Set when the entry has a duration. No `end` (or null) means still going.
  start: month.optional(),
  end: month.nullish(),
  tagline: optText(300),
  overview: optText(5000), // the v3 text, when it differs from `description`
  role: optText(120),
  skills: textList(60, 30).optional(),
  facts: facts.optional(),
  lineTitle: optText(200), // title on the line, when it differs from `title`
});

const caseFileSchema = z.strictObject({
  slug: z.string().regex(SLUG_PATTERN).max(SLUG_MAX),
  code: text(20),
  title: text(200),
  tagline: text(500),
  period,
  roleLine: text(200),
  status: z.literal('restricted'),
  tags: textList(60),
  skills: textList(60, 40), // toolkit names, used by the skill filter
  stack: textList(100, 30),
  topics: textList(200, 30),
  learned: textList(400),
  decisions: textList(400),
  flow: z.strictObject({ nodes: textList(100, 30), note: optText(500) }),
  links: links.optional(),
});

const workSchema = z.strictObject({
  id,
  slug: z.string().regex(SLUG_PATTERN).max(SLUG_MAX),
  company: text(200),
  role: text(200),
  mode: text(40),
  tagline: text(500),
  period,
  promotion: z.strictObject({ date: month, title: text(200) }).optional(),
  lineTitle: optText(200),
  caseFiles: z.array(caseFileSchema).max(20),
});

// The words of the home page, its photos, the contact details and the résumé link: one record, with
// the id "site" (src/content/site.json; src/config/site.ts reads it). There is no phone field.
const sitePhoto = z.strictObject({ src: imageRef, small: imageRef, alt: text(300) });
const siteSchema = z.strictObject({
  id: z.literal('site'),
  // The hero: the status line over the name, the summary paragraph under it.
  statusLine: text(80),
  // The month the content is true as of: where "Now" sits on the line.
  asOf: month,
  now: z.strictObject({ tagline: text(200), overview: text(1000), facts }),
  bio: text(600),
  // The hero's photo stack, top first (public/photos/, 1200 and 600 wide, 15:16).
  photos: z.array(sitePhoto).min(1).max(12),
  journeyIntro: text(400),
  terminus: z.strictObject({
    label: text(80),
    headline: text(160),
    line: text(600),
    workOnTitle: text(60),
    workOn: textList(120, 8),
    emailLabel: text(40),
    resumeLabel: text(40),
    resumeShortLabel: text(20),
    photo: z.strictObject({
      src: imageRef,
      small: imageRef,
      width: z.number().int().min(1).max(10000),
      height: z.number().int().min(1).max(10000),
      position: z.string().trim().regex(/^(left|center|right|top|bottom|\d{1,3}%)( (left|center|right|top|bottom|\d{1,3}%))?$/, 'Use a CSS position such as "left top" or "50% 20%"'),
      edge: z.string().regex(/^#[0-9a-f]{6}$/i, 'Use a colour such as #1a2a40'),
      alt: text(300),
    }),
  }),
  // The colophon, above the terminus card: credit · stack · last updated <month of the build>. Both
  // are optional; one left out is left out of the line, with its separator.
  footer: z.strictObject({ credit: optText(80), stack: optText(120) }),
  email: z.email().max(254),
  location: text(80),
  github: z.strictObject({ handle: text(60), url: httpUrl }),
  linkedin: z.strictObject({ handle: text(60), url: httpUrl }),
  // A link (such as a shared file), or /resume.pdf when the PDF is uploaded in the admin.
  resumeUrl: imageRef,
});

// One schema per content file (file name without .json -> array of records).
export const contentSchemas = {
  projects: z.array(projectSchema),
  techStacks: z.array(techStackSchema),
  timeline: z.array(timelineSchema),
  achievements: z.array(achievementSchema),
  work: z.array(workSchema),
  site: z.array(siteSchema).length(1),
};

export type Project = z.infer<typeof projectSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type TechStack = z.infer<typeof techStackSchema>;
export type TimelineItem = z.infer<typeof timelineSchema>;
export type Work = z.infer<typeof workSchema>;
export type CaseFile = z.infer<typeof caseFileSchema>;
export type SiteContent = z.infer<typeof siteSchema>;

export interface ContentMap {
  projects: Project[];
  techStacks: TechStack[];
  timeline: TimelineItem[];
  achievements: Achievement[];
  work: Work[];
  site: SiteContent[];
}
export type ContentName = keyof ContentMap;
