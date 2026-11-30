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
