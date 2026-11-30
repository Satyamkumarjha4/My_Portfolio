// URL slugs for projects (/projects/<slug>). Shared by the content migration, the admin
// server and the admin UI. Node runs this file directly via type stripping, so keep it to
// erasable TypeScript.

export const SLUG_MAX = 60;
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// "Binge+ – Movie & Web Series" -> "binge-plus-movie-and-web-series"
export const slugify = (title: string, max: number = SLUG_MAX): string => {
  const slug = title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= max) return slug;
  // Cut at a dash so no word is split, unless the first word alone is longer than max.
  const cut = slug.slice(0, max + 1);
  const dash = cut.lastIndexOf('-');
  return (dash > 0 ? cut.slice(0, dash) : cut.slice(0, max)).replace(/-+$/, '');
};

// `base` itself if free, otherwise base-2, base-3, ... (kept within SLUG_MAX).
export const uniqueSlug = (base: string, taken: Iterable<string>, max: number = SLUG_MAX): string => {
  const used = new Set(taken);
  const start = base || 'project';
  if (!used.has(start)) return start;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const candidate = `${start.slice(0, max - suffix.length).replace(/-+$/, '')}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
};
