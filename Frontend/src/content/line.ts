// The "line": the v3 timeline as plain data, ported from the prototype's algorithm
// (docs/v3/Main.dc.html). Pure: the content and the filters are passed in. "Now" is the month
// of `site.asOf`, never the visitor's clock, so every visitor sees the same line.
//
// Rows run from newest (top) to oldest. Lane 0 is the main line, where one-off events are stops.
// Anything with a duration is a branch from its start to its end: education in lane 1, work in
// lane 2, projects in the first free lane from 3. A branch that is still open ends at "Now".
import { formatMonth, formatPeriod, periodText, summaryOf } from './derive.ts';
import { caseFilePath, entryPath } from './routes.ts';
import type { Achievement, CaseFile, Project, TimelineItem, Work } from './schema.ts';

export const LINE_CATEGORIES = ['career', 'edu', 'proj', 'hack', 'cert'] as const;
export type LineCategory = (typeof LINE_CATEGORIES)[number];
export type LineKey = 'main' | 'edu' | 'work' | 'proj';
export type StopShape = 'milestone' | 'hackathon' | 'certificate';

// The fields of each record the line reads. Full records fit; so does the smaller copy the home
// page ships (src/content/lineIndex.ts), where texts the line derives are already derived.
export type LineProject = Pick<Project, 'slug' | 'title' | 'tier' | 'caseStatus' | 'code' | 'period' | 'periodLabel' | 'techStack' | 'summary'> &
  Partial<Pick<Project, 'description'>>;
export type LineWork = Pick<Work, 'slug' | 'company' | 'role' | 'tagline' | 'period' | 'promotion' | 'lineTitle'> & {
  // The toolkit lists each case file that has its slug, title and period (lineIndex.ts keeps them).
  caseFiles: readonly (Pick<CaseFile, 'skills'> & Partial<Pick<CaseFile, 'stack' | 'slug' | 'title' | 'period'>>)[];
};
export type LineTimelineItem = Pick<
  TimelineItem,
  'id' | 'slug' | 'type' | 'title' | 'lineTitle' | 'tagline' | 'date' | 'startDate' | 'start' | 'end' | 'future' | 'highlight' | 'skills'
> &
  Partial<Pick<TimelineItem, 'description'>>;
export type LineAchievement = Pick<Achievement, 'id' | 'slug' | 'title' | 'tagline' | 'date' | 'category' | 'future' | 'highlight'> &
  Partial<Pick<Achievement, 'issuer' | 'overview'>>;

export interface LineContent {
  projects: readonly LineProject[];
  work: readonly LineWork[];
  timeline: readonly LineTimelineItem[];
  achievements: readonly LineAchievement[];
  // `asOf` ("YYYY-MM") places "Now".
  site: { statusLine: string; asOf: string; now: { tagline: string } };
}

export interface LineOptions {
  filter?: readonly LineCategory[] | null; // none = every category
  skill?: string | null;
  detail?: 'highlights' | 'everything'; // only matters without a filter or a skill
}

export interface Card {
  ref: string; // slug (or id) of the record to open
  source: 'project' | 'work' | 'timeline' | 'achievement' | 'now';
  line: LineKey;
  category: LineCategory | 'always';
  status: 'active' | 'solved' | 'learning' | 'restricted' | 'record' | 'future';
  title: string; // as the line shows it (a role may follow: "hackCBS 8.0 · team lead"; a status never does)
  name: string; // the record's own name
  tag: string; // the small line above the title, e.g. "PROJECT · ACTIVE"
  subtitle: string;
  when: string;
  major: boolean; // a highlight
}

export type Segment =
  // A straight piece of a lane within one row.
  | { kind: 'rail'; lane: number; line: LineKey; from: 'top' | 'middle'; to: 'middle' | 'bottom'; dashed: boolean }
  // The curve between the main line and `lane`: `merge` at a branch's newest end, `fork` where it starts.
  | { kind: 'merge' | 'fork'; lane: number; line: LineKey }
  | { kind: 'mark'; lane: number; line: LineKey; shape: StopShape; large: boolean; future: boolean };

export type Row = { segments: Segment[] } & (
  | { type: 'year'; year: number }
  // `branch` is the row where a branch starts; it carries the branch's card.
  | { type: 'stop' | 'branch' | 'promotion'; lane: number; card: Card }
  // `title` is the branch's own name ("DBLLM", not "DBLLM · solved").
  | { type: 'merge'; lane: number; ref: string; source: Card['source']; title: string; month: string }
);

export interface Line {
  rows: Row[];
  lanes: number; // how many lanes to draw, the main line included
  nowRow: number;
  empty: boolean; // nothing but "Now" passed the filters
  counts: Record<LineCategory, number>; // entries per category with the skill filter applied, whatever the categories picked
}

interface Entry {
  card: Card;
  skills: Set<string>;
  tie: string; // order between entries that start at the same moment
}
interface Stop extends Entry {
  type: 'stop';
  t: number;
  shape: StopShape;
  large: boolean;
}
interface Span extends Entry {
  type: 'span';
  start: number; // month index
  end: number | null; // null = still open
  promotion?: { month: number; card: Card };
}
type Item = Stop | Span;

// Months since year 0, so that months can be compared and spaced.
const monthIndex = (value: string) => Number(value.slice(0, 4)) * 12 + Number(value.slice(5, 7)) - 1;

// Where inside a month things sit. A branch that ends in a month ends below one that starts in
// it (so a lane can be reused), a one-month branch has some height, and "Now" tops its month.
const START = 0.1;
const SHORT_END = 0.7;
const NOW = 0.99;

// The tag line of a card: what kind of entry it is and, for branches, its status. As in the prototype.
const STATUS_TAG: Record<Card['status'], string> = {
  active: 'ACTIVE', solved: 'SOLVED', learning: 'LEARNING', restricted: 'RESTRICTED FILE', record: '', future: 'UNDER CONSTRUCTION',
};
const LINE_TAG: Record<Exclude<LineKey, 'main'>, string> = { edu: 'EDUCATION', work: 'WORK', proj: 'PROJECT' };
const SHAPE_TAG: Record<StopShape, string> = { milestone: 'MILESTONE', hackathon: 'HACKATHON', certificate: 'CERTIFICATE' };
const branchTag = (line: Exclude<LineKey, 'main'>, status: Card['status']) => [LINE_TAG[line], STATUS_TAG[status]].filter(Boolean).join(' · ');
const stopTag = (shape: StopShape, future: boolean | undefined) => (future ? 'NEXT STATION · UNDER CONSTRUCTION' : SHAPE_TAG[shape]);

const normalise = (skill: string) => skill.toLowerCase().replace(/[^a-z0-9]/g, '');
const skillSet = (...lists: (readonly string[] | undefined)[]) => new Set(lists.flatMap((l) => l ?? []).map(normalise));

// The line under a timeline entry's or an achievement's title (the prototype's tagline rules).
export const lineSubtitle = (t: Pick<LineTimelineItem, 'tagline' | 'description'>): string => t.tagline ?? t.description ?? '';
export const achievementTagline = (a: Pick<LineAchievement, 'tagline' | 'issuer' | 'overview'>): string =>
  a.tagline ?? [a.issuer, a.overview].filter(Boolean).join('. ');

const stopTime = (date: string) => monthIndex(date) + (Number(date.slice(8, 10) || '1') - 1) / 40;

const projectItems = (projects: readonly LineProject[]): Span[] =>
  projects.flatMap((p) => {
    if (!p.period) return [];
    const major = p.tier === 'major';
    return [{
      type: 'span' as const,
      start: monthIndex(p.period.start),
      end: p.period.end === null ? null : monthIndex(p.period.end),
      skills: skillSet(p.techStack),
      tie: p.code ?? p.slug,
      card: {
        ref: p.slug, source: 'project' as const, line: 'proj' as const, category: 'proj' as const, status: p.caseStatus,
        title: p.title, name: p.title, tag: branchTag('proj', p.caseStatus),
        subtitle: summaryOf({ summary: p.summary, description: p.description ?? '' }), when: periodText(p), major,
      },
    }];
  });

const workItems = (work: readonly LineWork[]): Span[] =>
  work.map((w) => {
    const base = { ref: w.slug, source: 'work' as const, line: 'work' as const, category: 'career' as const, status: 'restricted' as const, major: true };
    return {
      type: 'span' as const,
      start: monthIndex(w.period.start),
      end: w.period.end === null ? null : monthIndex(w.period.end),
      skills: skillSet(...w.caseFiles.flatMap((c) => [c.skills, c.stack])),
      tie: w.slug,
      card: { ...base, title: w.lineTitle ?? w.company, name: w.company, tag: branchTag('work', 'restricted'), subtitle: w.tagline, when: formatPeriod(w.period) },
      promotion: w.promotion && {
        month: monthIndex(w.promotion.date),
        card: { ...base, title: w.promotion.title, name: w.company, tag: 'WORK · PROMOTION', subtitle: `${w.role} at ${w.company}.`, when: formatMonth(w.promotion.date) },
      },
    };
  });

const timelineItems = (timeline: readonly LineTimelineItem[], work: readonly LineWork[]): Item[] =>
  timeline.flatMap((t): Item[] => {
    // Jobs listed in work.json are drawn from there.
    if (t.type === 'WORK' && !t.future && work.some((w) => w.slug === t.slug)) return [];
    const category: LineCategory = t.type === 'WORK' ? 'career' : t.type === 'EDUCATION' ? 'edu' : 'hack';
    const span = t.start !== undefined && !t.future && t.type !== 'HACKATHON';
    const line: LineKey = !span ? 'main' : t.type === 'WORK' ? 'work' : 'edu';
    const ref = t.slug ?? t.id;
    const shape: StopShape = t.type === 'HACKATHON' ? 'hackathon' : 'milestone';
    const card: Card = {
      ref, source: 'timeline', line, category, status: t.future ? 'future' : 'record',
      title: t.lineTitle ?? t.title, name: t.title, tag: line === 'main' ? stopTag(shape, t.future) : branchTag(line, 'record'), subtitle: lineSubtitle(t), when: t.date, major: t.highlight === true,
    };
    const base = { card, skills: skillSet(t.skills), tie: ref };
    if (span) return [{ ...base, type: 'span', start: monthIndex(t.start as string), end: t.end ? monthIndex(t.end) : null }];
    if (!t.startDate) return []; // no date, no place on the line
    return [{ ...base, type: 'stop', t: stopTime(t.startDate), shape, large: false }];
  });

const achievementItems = (achievements: readonly LineAchievement[]): Stop[] =>
  achievements.map((a) => {
    const category: LineCategory = a.category === 'certification' ? 'cert' : a.category === 'hackathon' ? 'hack' : 'edu';
    const ref = a.slug ?? a.id;
    const shape: StopShape = category === 'cert' ? 'certificate' : category === 'hack' ? 'hackathon' : 'milestone';
    return {
      type: 'stop',
      t: stopTime(a.date),
      shape,
      large: false,
      skills: skillSet(),
      tie: ref,
      card: {
        ref, source: 'achievement', line: 'main', category, status: a.future ? 'future' : 'record',
        title: a.title, name: a.title, tag: stopTag(shape, a.future), subtitle: achievementTagline(a),
        when: formatMonth(a.date), major: a.highlight === true,
      },
    };
  });

const nowItem = (site: LineContent['site'], now: string): Stop => ({
  type: 'stop',
  t: monthIndex(now) + NOW,
  shape: 'milestone',
  large: true,
  skills: skillSet(),
  tie: '',
  card: {
    ref: 'now', source: 'now', line: 'main', category: 'always', status: 'record',
    title: site.statusLine, name: 'Now', tag: SHAPE_TAG.milestone, subtitle: site.now.tagline, when: formatMonth(now), major: true,
  },
});

interface Placed {
  item: Span;
  lane: number;
  from: number; // position of the start
  to: number | null; // position of the end; null = open
}

const assignLanes = (spans: readonly Span[], nowMonth: number): Placed[] => {
  const projectEnds: number[] = []; // per project lane, where its last branch ends
  return spans
    .filter((s) => s.start <= nowMonth)
    .map((item) => {
      const from = item.start + START;
      const open = item.end === null || item.end > nowMonth;
      const end = item.end as number;
      return { item, from, to: open ? null : end > item.start ? end : item.start + SHORT_END };
    })
    .sort((a, b) => a.from - b.from || a.item.tie.localeCompare(b.item.tie, 'en'))
    .map(({ item, from, to }) => {
      if (item.card.line === 'edu') return { item, from, to, lane: 1 };
      if (item.card.line === 'work') return { item, from, to, lane: 2 };
      let free = projectEnds.findIndex((end) => end < from);
      if (free === -1) free = projectEnds.length;
      projectEnds[free] = to ?? Infinity;
      return { item, from, to, lane: 3 + free };
    });
};

type Event = { t: number; rank: number } & (
  | { type: 'stop'; item: Stop }
  | { type: 'branch' | 'merge'; placed: Placed }
  | { type: 'promotion'; placed: Placed; card: Card }
);

// Every entry of the line but "Now", in the content's order.
const lineEntries = (content: LineContent): Item[] => [
  ...timelineItems(content.timeline, content.work),
  ...achievementItems(content.achievements),
  ...workItems(content.work),
  ...projectItems(content.projects),
];

// The toolkit's categories: the journey's five, and "other" for what fits none of them (shown
// under All only).
export type ToolkitCategory = LineCategory | 'other';

// One block of the toolkit's results: an entry of the line, or one case file of a company.
export interface SkillResult {
  key: string;
  path: string; // the case file it opens
  tag: string; // "PROJECT · ACTIVE", "WORK · ASTRO", …
  title: string;
  when: string;
  end: number; // month index of its end (open = after "Now"): newest first
  start: number; // and of its start, between two that end together
  major: boolean; // shown under Highlights
  category: ToolkitCategory;
}

// The category a result is filed under. Branches: work is Career, education Education, projects
// Projects. Stops: hackathons and certificates by their mark; the rest keep the journey's own
// category (a job to come is Career; Class 10, Class 12 and their records are Education).
export const resultCategory = (item: { type: 'stop' | 'span'; card: Card; shape?: StopShape }): ToolkitCategory => {
  const { card } = item;
  if (item.type === 'span') return card.line === 'work' ? 'career' : card.line === 'edu' ? 'edu' : card.line === 'proj' ? 'proj' : 'other';
  if (item.shape === 'hackathon') return 'hack';
  if (item.shape === 'certificate') return 'cert';
  return card.category === 'always' ? 'other' : card.category;
};

interface Usable {
  skills: Set<string>;
  result: SkillResult;
}

const usableEntries = (content: LineContent): Usable[] => {
  const after = monthIndex(content.site.asOf) + 1;
  const out: Usable[] = [];
  for (const e of lineEntries(content)) {
    const { card } = e;
    if (card.source === 'work') {
      // A company is listed as its case files, each with the company in its tag.
      const work = content.work.find((w) => w.slug === card.ref);
      const files = (work?.caseFiles ?? []).filter((c) => c.slug && c.title && c.period);
      if (work && files.length) {
        for (const c of files) {
          const period = c.period as NonNullable<typeof c.period>;
          out.push({
            skills: skillSet(c.skills, c.stack),
            result: {
              key: `work-${work.slug}-${c.slug}`, path: caseFilePath(work.slug, c.slug as string), tag: `WORK · ${work.company.toUpperCase()}`,
              title: c.title as string, when: formatPeriod(period), end: period.end === null ? after : monthIndex(period.end), start: monthIndex(period.start),
              major: true, category: 'career',
            },
          });
        }
        continue;
      }
    }
    const end = e.type === 'stop' ? e.t : e.end === null ? after : e.end;
    const start = e.type === 'stop' ? e.t : e.start;
    out.push({
      skills: e.skills,
      result: {
        key: `${card.source}-${card.ref}`, path: entryPath(card), tag: card.tag, title: card.title, when: card.when, end, start, major: card.major,
        category: resultCategory(e),
      },
    });
  }
  return out;
};

// Where a skill was used, for the toolkit: a function of the skill's name (matched as the skill
// filter matches it: case and punctuation do not matter) giving its results, newest first. The
// toolkit's number for a skill is the length of this list.
export const skillResults = (content: LineContent): ((skill: string) => SkillResult[]) => {
  const usable = usableEntries(content);
  return (skill) => {
    const wanted = normalise(skill);
    return usable
      .filter((u) => u.skills.has(wanted))
      .map((u) => u.result)
      .sort((a, b) => b.end - a.end || b.start - a.start);
  };
};

// The same skill, however it is written ("Node.js", "node js").
export const sameSkill = (a: string, b: string): boolean => normalise(a) === normalise(b);

export const buildLine = (content: LineContent, { filter, skill, detail = 'highlights' }: LineOptions = {}): Line => {
  const now = content.site.asOf;
  const nowMonth = monthIndex(now);
  const nowStop = nowItem(content.site, now);
  const entries = lineEntries(content);

  const categories = filter?.length ? new Set<string>(filter) : null;
  const wanted = skill ? normalise(skill) : null;
  // What each chip would show: the skill filter applies, the category filter does not.
  const counts = Object.fromEntries(
    LINE_CATEGORIES.map((c) => [c, entries.filter((e) => e.card.category === c && (!wanted || e.skills.has(wanted))).length]),
  ) as Record<LineCategory, number>;
  const visible = entries.filter(
    (e) =>
      (!categories || categories.has(e.card.category)) &&
      (!wanted || e.skills.has(wanted)) &&
      (categories !== null || wanted !== null || detail === 'everything' || e.card.major),
  );

  const placed = assignLanes(visible.filter((e): e is Span => e.type === 'span'), nowMonth);
  const events: Event[] = [
    ...[nowStop, ...visible.filter((e): e is Stop => e.type === 'stop')].map((item): Event => ({ type: 'stop', item, t: item.t, rank: 1 })),
    // reversed: of two branches that start in the same month, the newer one goes on top
    ...[...placed].reverse().flatMap((p): Event[] => {
      const out: Event[] = [{ type: 'branch', placed: p, t: p.from, rank: 2 }];
      if (p.to !== null) out.push({ type: 'merge', placed: p, t: p.to, rank: 0 });
      const promotion = p.item.promotion;
      if (promotion && promotion.month <= nowMonth) {
        // inside the branch, even in its first or last month
        const t = Math.max(p.from + 0.01, Math.min(promotion.month + START, (p.to ?? Infinity) - 0.01));
        out.push({ type: 'promotion', placed: p, card: promotion.card, t, rank: 1 });
      }
      return out;
    }),
  ];
  events.sort((a, b) => b.t - a.t || a.rank - b.rank); // stable: ties keep the content's order

  const rows: Row[] = [];
  const mergeRow = new Map<Placed, number>();
  const startRow = new Map<Placed, number>();
  let nowRow = -1;
  let year: number | null = null;
  for (const e of events) {
    const y = Math.floor(e.t / 12);
    if (y !== year) {
      rows.push({ type: 'year', year: y, segments: [] });
      year = y;
    }
    const at = rows.length;
    if (e.type === 'stop') {
      if (e.item === nowStop) nowRow = at;
      rows.push({ type: 'stop', lane: 0, card: e.item.card, segments: [] });
    } else if (e.type === 'branch') {
      startRow.set(e.placed, at);
      rows.push({ type: 'branch', lane: e.placed.lane, card: e.placed.item.card, segments: [] });
    } else if (e.type === 'promotion') {
      rows.push({ type: 'promotion', lane: e.placed.lane, card: e.card, segments: [] });
    } else {
      mergeRow.set(e.placed, at);
      const { card, end, start } = e.placed.item;
      const month = Math.max(start, end as number);
      const iso = `${Math.floor(month / 12)}-${String((month % 12) + 1).padStart(2, '0')}`;
      rows.push({ type: 'merge', lane: e.placed.lane, ref: card.ref, source: card.source, title: card.name, month: formatMonth(iso), segments: [] });
    }
  }

  // The main line: dashed after "Now", which is still to come.
  const last = rows.length - 1;
  rows.forEach((row, i) => {
    const rail = (from: 'top' | 'middle', to: 'middle' | 'bottom', dashed: boolean) =>
      row.segments.push({ kind: 'rail', lane: 0, line: 'main', from, to, dashed });
    if (i < nowRow) rail(i === 0 ? 'middle' : 'top', 'bottom', true);
    else if (i === nowRow) {
      if (i > 0) rail('top', 'middle', true);
      if (i < last) rail('middle', 'bottom', false);
    } else rail('top', i === last ? 'middle' : 'bottom', false);
  });

  for (const p of placed) {
    const top = p.to === null ? nowRow : (mergeRow.get(p) as number);
    const bottom = startRow.get(p) as number;
    const line = p.item.card.line;
    rows[top].segments.push({ kind: 'merge', lane: p.lane, line });
    for (let i = top + 1; i < bottom; i++) rows[i].segments.push({ kind: 'rail', lane: p.lane, line, from: 'top', to: 'bottom', dashed: false });
    rows[bottom].segments.push({ kind: 'fork', lane: p.lane, line });
  }

  // Marks last, so they are drawn over the lines.
  for (const p of placed) {
    const line = p.item.card.line;
    rows[startRow.get(p) as number].segments.push({ kind: 'mark', lane: 0, line, shape: 'milestone', large: false, future: false });
  }
  for (const e of events) {
    if (e.type === 'stop') {
      const row = rows.find((r) => r.type === 'stop' && r.card === e.item.card) as Row;
      row.segments.push({ kind: 'mark', lane: 0, line: 'main', shape: e.item.shape, large: e.item.large, future: e.item.card.status === 'future' });
    } else if (e.type === 'promotion') {
      const row = rows.find((r) => r.type === 'promotion' && r.card === e.card) as Row;
      row.segments.push({ kind: 'mark', lane: e.placed.lane, line: 'work', shape: 'milestone', large: false, future: false });
    }
  }

  return {
    rows,
    lanes: 1 + Math.max(2, ...placed.map((p) => p.lane)),
    nowRow,
    empty: visible.length === 0,
    counts,
  };
};
