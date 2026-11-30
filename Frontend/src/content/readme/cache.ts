// The shape of a cached README (src/generated/readmes/<slug>.json, written by scripts/readmes.mjs)
// and the rule for whether it is worth showing. Plain data and one pure function, safe for the
// browser: nothing here parses markdown.

export type ReadmeStatus = 'ok' | 'not-found' | 'skipped' | 'too-large';

export interface ReadmeCache {
  $generated?: string;
  slug: string;
  status: ReadmeStatus;
  // For "skipped": disabled, profile, file, not-github or not-markdown.
  reason?: string;
  source: { owner: string; repo: string; ref?: string; path?: string; htmlUrl?: string } | null;
  request?: { ref: string | null; path: string | null };
  sha?: string | null;
  etag?: string | null;
  fetchedAt?: string;
  html?: string | null;
  headings?: { id: string; text: string; depth: number }[];
  textLength?: number;
}

// A README with less text than this (after its title was dropped) adds nothing: an empty
// "# AI_Projects" is 0 characters.
export const MIN_README_TEXT = 200;

// 'show'       render the README
// 'too-large'  say so, and link to it on GitHub
// 'hidden'     render nothing (no README, skipped, private, or too short to be worth a section)
export const readmeView = (cache: ReadmeCache | null | undefined): 'show' | 'too-large' | 'hidden' => {
  if (!cache) return 'hidden';
  if (cache.status === 'too-large' && cache.source?.htmlUrl) return 'too-large';
  if (cache.status === 'ok' && typeof cache.html === 'string' && (cache.textLength ?? 0) >= MIN_README_TEXT) return 'show';
  return 'hidden';
};
