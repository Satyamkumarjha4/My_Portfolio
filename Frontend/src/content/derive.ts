// Free-text timeline labels ("2023 - Present", "Aug 2024") -> sortable ISO date, using the
// first 19xx/20xx year (Jan 1st, UTC). Same rule the backend used and the migration
// backfilled with, so derived values match the existing data exactly.
export const deriveStartDate = (label: string): string | null => {
  const year = /\b(19|20)\d{2}\b/.exec(label)?.[0];
  return year ? `${year}-01-01T00:00:00.000Z` : null;
};

// Card and meta-description text for a project: its `summary`, or when there is none the
// start of `description`, cut at a word boundary so the result is at most `max` characters.
export const SUMMARY_MAX = 160;

export const truncateAtWord = (text: string, max: number = SUMMARY_MAX): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const room = clean.slice(0, max - 1); // leave one character for the ellipsis
  const space = room.lastIndexOf(' ');
  return `${(space > 0 ? room.slice(0, space) : room).replace(/[\s,;:.\-–—]+$/, '')}…`;
};

export const summaryOf = (project: { summary?: string | null; description: string }): string =>
  project.summary?.trim() || truncateAtWord(project.description);

// Timeline entries whose date label says they are still going ("2023 - Present",
// "2023 - 2027 (Expected)", "Current") get a "Now" marker. Derived from the label, so the
// content needs no extra field.
export const isCurrentLabel = (label: string): boolean => /present|expected|current/i.test(label);

// "NPTEL" -> "NP", "Smart India Hackathon" -> "SI", "Internshala" -> "IN": two letters to put
// in a tile where an issuer has no logo. Empty for a name with no letters.
export const issuerInitials = (name: string): string => {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (words.length === 0) return '';
  const letters = words.length === 1 ? Array.from(words[0]).slice(0, 2) : words.slice(0, 2).map((w) => Array.from(w)[0]);
  return letters.join('').toUpperCase();
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-06" or an ISO date -> "Jun 2026".
export const formatMonth = (value: string): string => `${MONTHS[Number(value.slice(5, 7)) - 1]} ${value.slice(0, 4)}`;

// "May 2025", "Jun – Aug 2026", "Aug 2024 – Aug 2025", "Jun 2026 – now".
export const formatPeriod = ({ start, end }: { start: string; end: string | null }): string => {
  if (end === null) return `${formatMonth(start)} – now`;
  if (end === start) return formatMonth(start);
  const from = start.slice(0, 4) === end.slice(0, 4) ? formatMonth(start).slice(0, 3) : formatMonth(start);
  return `${from} – ${formatMonth(end)}`;
};

type Written = {
  periodLabel?: string;
  period?: { start: string; end: string | null };
  approach?: string;
  architecture?: { system?: string; note?: string; nodes: { id: string; label: string }[]; edges?: { from: string; to: string; label?: string }[] };
  learnings?: string;
  learned?: string[];
  concepts?: string[];
};

export const periodText = (p: Written): string => p.periodLabel?.trim() || (p.period ? formatPeriod(p.period) : '');

// The "Approach & architecture" text of the current project page, in RichText's plain format.
export const approachText = ({ approach, architecture: a }: Written): string => {
  if (!a) return approach ?? '';
  const label = (id: string) => a.nodes.find((n) => n.id === id)?.label ?? id;
  const graph = a.edges?.length
    ? a.edges.map((e) => `- ${label(e.from)} → ${label(e.to)}${e.label ? ` (${e.label})` : ''}`).join('\n')
    : a.nodes.map((n) => n.label).join(' → ');
  const drawn = ['## Architecture', graph, a.note, a.system].filter(Boolean).join('\n\n');
  return [approach, drawn].filter(Boolean).join('\n\n');
};

export const learningsText = ({ learnings, learned, concepts }: Written): string =>
  learnings?.trim() ? learnings : (learned ?? concepts ?? []).map((x) => `- ${x}`).join('\n');
