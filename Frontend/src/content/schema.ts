// Schemas for the content JSON files (moved from Backend/src/utils/schemas.js).
// Used at build time by scripts/validate-content.mjs, which Node runs directly, so keep
// this file to erasable TypeScript (no enums, no parameter properties) and use explicit
// ".ts" extensions on relative imports.
import { z } from 'zod';
import { TECH_CATEGORIES, TIMELINE_TYPES } from './enums.ts';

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

export const projectSchema = z.strictObject({
  id,
  title: text(200),
  description: text(5000),
  techStack: stringList,
  tags: stringList,
  imageUrl: imageRef,
  githubUrl: httpUrl,
  demoUrl: httpUrl,
  imageOnRight: z.boolean(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
  caseStudy: z.string().trim().max(20000).nullish(),
});

export const achievementSchema = z.strictObject({
  id,
  title: text(200),
  date: isoDate,
  overview: text(5000),
  // "" is legacy: three live rows were saved with an empty string before validation existed.
  // The UI treats it the same as null (no certificate).
  certificate: z.union([imageRef, z.literal('')]).nullish(),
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
