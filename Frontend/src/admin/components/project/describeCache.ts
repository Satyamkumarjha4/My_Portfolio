import { MIN_README_TEXT, readmeView, type ReadmeCache } from '../../../content/readme/cache';

const SKIP_REASON: Record<string, string> = {
    disabled: 'README is switched off for this project.',
    profile: 'The GitHub link is an account page, not a repository.',
    file: 'The GitHub link points at one file, which says nothing about the project.',
    'not-github': 'The link is not a GitHub repository.',
    'not-markdown': 'The README is not a markdown file (.rst, .txt).',
};

// What the cached copy (src/generated/readmes/<slug>.json) says right now. It reflects the settings
// that were last saved and refreshed, not what is typed in this form.
export const describeCache = (cache: ReadmeCache | null | undefined): { tone: 'ok' | 'warn' | 'info'; text: string } => {
    if (cache === undefined) return { tone: 'info', text: 'Checking the cached copy…' };
    if (cache === null) return { tone: 'info', text: 'No cached copy yet. Run "npm run readmes" to fetch it.' };
    const repo = cache.source ? `${cache.source.owner}/${cache.source.repo}` : '';
    const when = cache.fetchedAt ? new Date(cache.fetchedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : null;
    switch (cache.status) {
        case 'ok': {
            const kb = cache.html ? `${(cache.html.length / 1024).toFixed(1)} kB of HTML` : 'no HTML';
            const shown = readmeView(cache) === 'show';
            return {
                tone: shown ? 'ok' : 'warn',
                text: `Cached: ok · ${repo}${when ? ` · fetched ${when}` : ''} · ${kb}, ${cache.textLength ?? 0} characters of text.${shown ? '' : ` Too short to show (under ${MIN_README_TEXT} characters), so the page has no README section.`}`,
            };
        }
        case 'not-found':
            return { tone: 'warn', text: `GitHub has no README at ${repo || 'that address'} (or the repository is private), so the page shows none.` };
        case 'too-large':
            return { tone: 'warn', text: `${repo} has a README over the size limit (100 kB of markdown or 150 kB of HTML). The page links to it on GitHub instead.` };
        default:
            return { tone: 'info', text: `Skipped: ${SKIP_REASON[cache.reason ?? ''] ?? cache.reason ?? 'no reason given'}` };
    }
};
