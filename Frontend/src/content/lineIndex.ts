// The home page's copy of the content: only the fields the line (and the hero's "latest case
// file" link) read, with the texts the line derives already derived. The build makes it from the
// JSON files (scripts/line-index.mjs serves it as the module "virtual:line-index"), so the full
// records, the case-file text and the READMEs load only with the case-file route.
//
// Used by the build and by tests, so keep it to erasable TypeScript and use ".ts" on relative imports.
import { summaryOf } from './derive.ts';
import { achievementTagline, lineSubtitle, type LineAchievement, type LineProject, type LineTimelineItem, type LineWork } from './line.ts';
import type { Achievement, Project, TechStack, TimelineItem, Work } from './schema.ts';

export interface LineIndex {
  projects: LineProject[];
  work: LineWork[];
  timeline: LineTimelineItem[];
  achievements: LineAchievement[];
  // The toolkit: groups in the order the content first names them, skills by their `order`.
  toolkit: ToolkitGroup[];
}

export interface ToolkitGroup {
  name: string;
  skills: string[];
}

export interface FullContent {
  projects: readonly Project[];
  work: readonly Work[];
  timeline: readonly TimelineItem[];
  achievements: readonly Achievement[];
  techStacks: readonly TechStack[];
}

type ToolkitSkill = { name: string; category: string; order?: number };

export const toolkitGroups = (techStacks: readonly ToolkitSkill[]): ToolkitGroup[] => {
  const groups = new Map<string, ToolkitSkill[]>();
  for (const t of techStacks) groups.set(t.category, [...(groups.get(t.category) ?? []), t]);
  return [...groups].map(([name, list]) => ({ name, skills: [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((t) => t.name) }));
};

// Copies the listed keys that are present (JSON has no undefined, so absent keys stay absent).
const pick = <T extends object, K extends keyof T>(record: T, keys: readonly K[]): Pick<T, K> => {
  const out = {} as Pick<T, K>;
  for (const k of keys) if (record[k] !== undefined) out[k] = record[k];
  return out;
};

const unique = (lists: readonly (readonly string[] | undefined)[]): string[] => [...new Set(lists.flatMap((l) => l ?? []))];

export const toLineIndex = ({ projects, work, timeline, achievements, techStacks }: FullContent): LineIndex => ({
  projects: projects.map((p) => ({
    ...pick(p, ['slug', 'title', 'tier', 'caseStatus', 'code', 'period', 'periodLabel', 'techStack']),
    summary: summaryOf(p),
  })),
  work: work.map((w) => ({
    ...pick(w, ['slug', 'company', 'role', 'tagline', 'period', 'promotion', 'lineTitle']),
    // The toolkit lists each case file (its name, dates and skills); the skill filter needs the names once.
    caseFiles: w.caseFiles.map((c) => ({ slug: c.slug, title: c.title, period: c.period, skills: unique([c.skills, c.stack]) })),
  })),
  timeline: timeline.map((t) => ({
    ...pick(t, ['id', 'slug', 'type', 'title', 'lineTitle', 'date', 'startDate', 'start', 'end', 'future', 'highlight', 'skills']),
    tagline: lineSubtitle(t),
  })),
  achievements: achievements.map((a) => ({
    ...pick(a, ['id', 'slug', 'title', 'date', 'category', 'future', 'highlight']),
    tagline: achievementTagline(a),
  })),
  toolkit: toolkitGroups(techStacks),
});
