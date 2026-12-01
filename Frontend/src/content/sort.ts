// Sort rules carried over from the retired backend's controllers (see the v1-fullstack tag).
// Pure functions: they return a new array and never mutate their input.
import { TECH_CATEGORIES } from './enums.ts';
import type { Achievement, Project, TechStack, TimelineItem } from './schema.ts';

// Locale-aware like Postgres' default collation (case-insensitive-ish), not raw code-unit order.
const byText = (a: string, b: string) => a.localeCompare(b, 'en');
const time = (iso: string) => new Date(iso).getTime();

// sortOrder asc (missing = 0, the database default), then title asc.
export const sortProjects = (items: readonly Project[]): Project[] =>
  [...items].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || byText(a.title, b.title));

// date desc (newest first).
export const sortAchievements = (items: readonly Achievement[]): Achievement[] =>
  [...items].sort((a, b) => time(b.date) - time(a.date));

// Category by position in the enum declaration (Postgres sorted enums that way), then name asc.
export const sortTechStacks = (items: readonly TechStack[]): TechStack[] =>
  [...items].sort(
    (a, b) => TECH_CATEGORIES.indexOf(a.category) - TECH_CATEGORIES.indexOf(b.category) || byText(a.name, b.name)
  );

// startDate desc with missing dates last, then title asc.
export const sortTimeline = (items: readonly TimelineItem[]): TimelineItem[] =>
  [...items].sort((a, b) => {
    if (a.startDate && b.startDate) return time(b.startDate) - time(a.startDate) || byText(a.title, b.title);
    if (a.startDate) return -1;
    if (b.startDate) return 1;
    return byText(a.title, b.title);
  });
