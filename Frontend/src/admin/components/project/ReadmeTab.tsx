import React, { useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { adminApi, type RefreshReadmesResponse } from '../../api';
import { getErrorMessage } from '../../hooks';
import { Field, inputClass } from '../fields';
import { useReadme } from '../../../ui/hooks/useReadme';
import { describeCache } from './describeCache';
import type { TabProps } from './types';

const OPTIONS = [
    { value: 'auto', label: 'Auto', hint: "Use the repository in the GitHub URL (when it is a repository link)." },
    { value: 'custom', label: 'Custom repository', hint: 'Show the README of a different repository, folder or branch.' },
    { value: 'off', label: 'Off', hint: 'Never show a README for this project.' },
] as const;

const TONE: Record<'ok' | 'warn' | 'info', string> = {
    ok: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200',
    warn: 'border-amber-500/40 bg-amber-500/10 text-amber-200',
    info: 'border-gray-600 bg-gray-700/40 text-gray-300',
};

const CacheStatus: React.FC<{ slug: string }> = ({ slug }) => {
    const cache = useReadme(slug.trim() || undefined);
    const { tone, text } = describeCache(slug.trim() ? cache : null);
    return (
        <div data-testid="readme-cache-status" role="status" className={`rounded-lg border p-3 text-sm ${TONE[tone]}`}>
            <p className="font-medium text-white">Cached copy</p>
            <p className="mt-1">{text}</p>
        </div>
    );
};

// Starts the "Refresh READMEs" workflow on GitHub through the dev server (gh workflow run), then shows
// the run's link. Where gh cannot be used it shows the command to run instead.
const RefreshButton: React.FC = () => {
    const [busy, setBusy] = useState(false);
    const [result, setResult] = useState<RefreshReadmesResponse | null>(null);
    const [error, setError] = useState('');

    const refresh = async () => {
        setBusy(true);
        setResult(null);
        setError('');
        try {
            setResult(await adminApi.post<RefreshReadmesResponse>('/refresh-readmes'));
        } catch (err) {
            setError(getErrorMessage(err, 'Could not start the workflow.'));
        } finally {
            setBusy(false);
        }
    };

    const link = result?.runUrl ?? result?.workflowUrl ?? null;
    return (
        <div className="space-y-2">
            <button
                type="button"
                onClick={refresh}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-gray-700 px-3 py-1.5 text-sm text-gray-200 hover:bg-gray-600 disabled:opacity-50"
            >
                <RefreshCw className={`h-4 w-4 ${busy ? 'animate-spin' : ''}`} aria-hidden="true" />
                {busy ? 'Starting…' : 'Refresh READMEs'}
            </button>
            {error && <p role="alert" className="text-sm text-red-400">{error}</p>}
            {result?.started && (
                <p role="status" className="text-sm text-emerald-300">
                    Workflow started.{' '}
                    {link && (
                        <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline">
                            {result.runUrl ? 'View the run' : 'Open the workflow'} <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                    )}{' '}
                    When it finishes it commits to <code className="text-gray-200">main</code>: pull before publishing again.
                </p>
            )}
            {result && !result.started && (
                <div role="status" className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
                    <p>It was not started{result.reason ? `: ${result.reason}` : '.'}</p>
                    <p className="mt-1">Run this in a terminal instead:</p>
                    <code className="mt-1 block rounded bg-gray-900 px-2 py-1 text-gray-100">{result.command}</code>
                    {result.workflowUrl && (
                        <a href={result.workflowUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex items-center gap-1 underline">
                            Or use Actions → Run workflow <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                    )}
                </div>
            )}
        </div>
    );
};

const ReadmeTab: React.FC<TabProps> = ({ form, errors, set }) => (
    <div className="space-y-4">
        <p className="text-sm text-gray-400">
            Which GitHub README the project page may show, as a collapsible section at the bottom of the page. The READMEs are fetched
            and cleaned up by a build step and stored in the repository, so the site never contacts GitHub when someone visits.
        </p>
        <CacheStatus slug={form.slug} />
        <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-white mb-2">README source</legend>
            {OPTIONS.map((o) => (
                <label key={o.value} className="flex items-start gap-3 rounded-lg border border-gray-600 p-3 text-sm text-gray-200 has-[:checked]:border-indigo-500">
                    <input type="radio" name="readmeMode" value={o.value} checked={form.readmeMode === o.value} onChange={() => set('readmeMode', o.value)} className="mt-1" />
                    <span>
                        <span className="font-medium text-white">{o.label}</span>
                        <span className="block text-gray-400">{o.hint}</span>
                    </span>
                </label>
            ))}
        </fieldset>
        <div className="rounded-lg border border-gray-600 p-3 text-sm text-gray-300">
            <p className="font-medium text-white">Refreshing</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-gray-400">
                <li>Saving a change here only changes the setting. The README itself is refreshed by <code className="text-gray-200">npm run readmes</code> (locally), or by the <em>Refresh READMEs</em> workflow on GitHub (every Monday, or Actions → Run workflow; <code className="text-gray-200">gh workflow run readmes.yml</code>).</li>
                <li>The workflow commits to <code className="text-gray-200">main</code>. Pull before publishing here again, or this admin will say your branch is behind.</li>
            </ul>
        </div>
        <RefreshButton />
        {form.readmeMode === 'custom' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <Field id="readmeRepo" label="Repository *" error={errors.readmeRepo}>
                    <input id="readmeRepo" type="text" value={form.readmeRepo} onChange={(e) => set('readmeRepo', e.target.value)} placeholder="owner/repo" spellCheck={false} className={inputClass} />
                </Field>
                <Field id="readmePath" label="Folder (optional)">
                    <input id="readmePath" type="text" value={form.readmePath} onChange={(e) => set('readmePath', e.target.value)} placeholder="apps/web" spellCheck={false} className={inputClass} />
                </Field>
                <Field id="readmeRef" label="Branch or tag (optional)">
                    <input id="readmeRef" type="text" value={form.readmeRef} onChange={(e) => set('readmeRef', e.target.value)} placeholder="main" spellCheck={false} className={inputClass} />
                </Field>
            </div>
        )}
    </div>
);

export default ReadmeTab;
