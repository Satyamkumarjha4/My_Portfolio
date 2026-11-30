// Schemas for the content JSON files (moved from Backend/src/utils/schemas.js).
// Used at build time by scripts/validate-content.mjs, which Node runs directly, so keep
// this file to erasable TypeScript (no enums, no parameter properties) and use explicit
// ".ts" extensions on relative imports.
import { z } from 'zod';
import { ACHIEVEMENT_CATEGORIES, PROJECT_STATUSES, PROJECT_TYPES, TECH_CATEGORIES, TIMELINE_TYPES } from './enums.ts';
import { SLUG_MAX, SLUG_PATTERN } from './slug.ts';

const text = (max: number) => z.string().trim().min(1).max(max);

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
const id = z.string().trim().min(1).max(100);

// Optional text: the admin drops blank values, so min(1) still holds when the key is present.
const optText = (max: number) => text(max).optional();

const slug = z.string().trim().min(3).max(SLUG_MAX).regex(SLUG_PATTERN, 'Use lowercase letters, digits and single dashes');

// "owner/repo" of the GitHub repository whose README a project page shows.
const repoRef = z.string().trim().regex(/^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/, 'Use owner/repo');

const figure = z.strictObject({ src: imageRef, alt: text(200), caption: optText(200) });

// Key order is the order records are written in. Keys that existed before schema v2 keep
// their relative order, so the v2 migration only adds lines to the JSON files.
export const projectSchema = z.strictObject({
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
  githubUrl: httpUrl,
  demoUrl: httpUrl.nullish(),
  featured: z.boolean().optional(),
  status: z.enum(PROJECT_STATUSES).optional(),
  projectType: z.enum(PROJECT_TYPES).optional(),
  role: optText(120),
  period: optText(40), // free text like timeline.date: "2025", "Mar – May 2025"
  teamSize: z.number().int().min(1).max(50).optional(),
  problem: optText(3000),
  approach: optText(5000),
  architecture: figure.optional(),
  highlights: z.array(text(200)).max(8).optional(),
  stackDetails: z.array(z.strictObject({ name: text(60), purpose: text(200) })).max(20).optional(),
  metrics: z.array(z.strictObject({ value: text(30), label: text(60), context: optText(200) })).max(6).optional(),
  challenges: optText(3000),
  learnings: optText(3000),
  screenshots: z.array(figure).max(12).optional(),
  // false = never show a README; omitted = derive the repo from githubUrl.
  readme: z.union([z.literal(false), z.strictObject({ repo: repoRef, path: optText(200), ref: optText(100) })]).optional(),
  // Deprecated: still read by the current pages, removed together with them (redesign phase 3).
  imageOnRight: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  caseStudy: z.string().trim().max(20000).nullish(),
});

export const achievementSchema = z.strictObject({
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
});

export const techStackSchema = z.strictObject({
  id,
  name: text(100),
  category: z.enum(TECH_CATEGORIES),
  proficiency: z.number().int().min(1).max(100),
  description: text(1000),
  iconName: text(100),
});

export const timelineSchema = z.strictObject({
  id,
  title: text(200),
  date: text(100), // free-text label shown in the UI, e.g. "2022 - 2026"
  description: text(5000),
  type: z.enum(TIMELINE_TYPES),
  remarks: z.string().trim().max(2000).nullish(),
  startDate: isoDate.nullish(), // sortable form of `date`
});

// One schema per content file (file name without .json -> array of records).
export const contentSchemas = {
  projects: z.array(projectSchema),
  techStacks: z.array(techStackSchema),
  timeline: z.array(timelineSchema),
  achievements: z.array(achievementSchema),
};

export type Project = z.infer<typeof projectSchema>;
export type Achievement = z.infer<typeof achievementSchema>;
export type TechStack = z.infer<typeof techStackSchema>;
export type TimelineItem = z.infer<typeof timelineSchema>;

export interface ContentMap {
  projects: Project[];
  techStacks: TechStack[];
  timeline: TimelineItem[];
  achievements: Achievement[];
}
export type ContentName = keyof ContentMap;
