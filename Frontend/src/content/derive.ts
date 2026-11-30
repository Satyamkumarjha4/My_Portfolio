// Free-text timeline labels ("2023 - Present", "Aug 2024") -> sortable ISO date, using the
// first 19xx/20xx year (Jan 1st, UTC). Same rule the backend used and the migration
// backfilled with, so derived values match the existing data exactly.
export const deriveStartDate = (label: string): string | null => {
  const year = /\b(19|20)\d{2}\b/.exec(label)?.[0];
  return year ? `${year}-01-01T00:00:00.000Z` : null;
};
