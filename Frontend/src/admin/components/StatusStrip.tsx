import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, ArrowDownToLine, CheckCircle2, GitBranch, Loader2, Undo2 } from 'lucide-react';
import { adminApi, isTerminal, type DeployState, type StatusResponse } from '../api';
import { getErrorMessage } from '../hooks';

const DEPLOY_LABEL: Record<DeployState, string> = {
    pushed: 'pushed',
    building: 'building…',
    ready: 'ready',
    failed: 'build failed',
    unknown: 'status unknown',
};

// Everything shown here comes from GET /status (the dev server holds the last publish and its
// deploy state), so reloading the page mid-publish loses nothing.
const StatusStrip: React.FC = () => {
    const [status, setStatus] = useState<StatusResponse | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [working, setWorking] = useState<null | 'pull' | 'undo'>(null);
    const [confirmUndo, setConfirmUndo] = useState(false);

    const load = useCallback(async (fetchRemote: boolean) => {
        try {
            setStatus(await adminApi.get<StatusResponse>(`/status${fetchRemote ? '?fetch=1' : ''}`));
            setError(null);
        } catch (err) {
            setError(getErrorMessage(err, 'Cannot read git status'));
        }
    }, []);

    useEffect(() => {
        load(true);
    }, [load]);

    const deploy = status?.lastPublish?.deploy;
    const active = Boolean(status?.busy) || (status?.lastPublish?.ok === true && deploy != null && !isTerminal(deploy.state));
    useEffect(() => {
        const timer = setInterval(() => load(false), active ? 3000 : 30000);
        return () => clearInterval(timer);
    }, [active, load]);

    const run = async (kind: 'pull' | 'undo') => {
        setWorking(kind);
        setConfirmUndo(false);
        try {
            await adminApi.post(kind === 'pull' ? '/pull' : '/undo-last');
            setError(null);
        } catch (err) {
            setError(getErrorMessage(err, `${kind} failed`));
        } finally {
            setWorking(null);
            await load(true);
        }
    };

    if (!status) {
        return <div role="status" className="px-6 py-2 text-sm text-gray-400">{error ?? 'Reading git status…'}</div>;
    }

    const last = status.lastPublish;
    const wrongBranch = status.branch !== status.expectedBranch;
    const behind = status.behind ?? 0;
    const ahead = status.ahead ?? 0;

    return (
        <div className="border-b border-gray-700/50 bg-gray-900/60 text-sm text-gray-300" data-testid="status-strip">
            <div className="container mx-auto px-6 py-2 flex flex-wrap items-center gap-x-5 gap-y-2">
                <span className="inline-flex items-center gap-1.5">
                    <GitBranch className="h-4 w-4 text-indigo-400" aria-hidden="true" />
                    <code className={wrongBranch ? 'text-red-300' : ''}>{status.branch}</code>
                    {wrongBranch && <span className="text-red-300">(publishing needs {status.expectedBranch})</span>}
                </span>

                <span data-testid="sync-state" className={behind > 0 || ahead > 0 ? 'text-yellow-300' : 'text-gray-400'}>
                    {status.behind === null ? 'sync unknown' : behind === 0 && ahead === 0 ? 'in sync with origin' : `${ahead} ahead · ${behind} behind`}
                </span>

                {behind > 0 && (
                    <button onClick={() => run('pull')} disabled={working !== null} className="inline-flex items-center gap-1.5 rounded-md bg-indigo-500 px-2.5 py-1 text-white hover:bg-indigo-600 disabled:opacity-50">
                        {working === 'pull' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ArrowDownToLine className="h-3.5 w-3.5" aria-hidden="true" />}
                        Pull
                    </button>
                )}

                {status.dirtyContent.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 text-yellow-300" title={status.dirtyContent.join('\n')}>
                        <AlertTriangle className="h-4 w-4" aria-hidden="true" /> uncommitted content edits ({status.dirtyContent.length})
                    </span>
                )}

                {last && (
                    <span data-testid="last-publish" className="inline-flex items-center gap-1.5">
                        {last.ok ? <CheckCircle2 className="h-4 w-4 text-green-400" aria-hidden="true" /> : <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />}
                        <span className="max-w-xs truncate" title={last.message}>{last.kind === 'undo' ? 'Undo: ' : ''}{last.message}</span>
                        {last.ok && last.sha && <code>{last.sha.slice(0, 7)}</code>}
                        {last.ok && deploy && (
                            <span data-testid="deploy-state">
                                · {DEPLOY_LABEL[deploy.state]}
                                {deploy.url && <> (<a href={deploy.url} target="_blank" rel="noreferrer" className="underline">Vercel</a>)</>}
                            </span>
                        )}
                        {last.ok && !deploy && last.commitUrl && <a href={last.commitUrl} target="_blank" rel="noreferrer" className="underline">commit</a>}
                        {!last.ok && <span className="text-red-300">failed at {last.step ?? 'unknown'}</span>}
                    </span>
                )}

                <span className="ml-auto inline-flex items-center gap-2">
                    {confirmUndo ? (
                        <>
                            <span>Revert the last admin publish and push?</span>
                            <button onClick={() => run('undo')} className="rounded-md bg-red-500 px-2.5 py-1 text-white hover:bg-red-600">Yes, undo</button>
                            <button onClick={() => setConfirmUndo(false)} className="rounded-md bg-gray-700 px-2.5 py-1 hover:bg-gray-600">No</button>
                        </>
                    ) : (
                        <button onClick={() => setConfirmUndo(true)} disabled={working !== null || status.busy} className="inline-flex items-center gap-1.5 rounded-md bg-gray-700 px-2.5 py-1 hover:bg-gray-600 disabled:opacity-50">
                            {working === 'undo' ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />}
                            Undo last publish
                        </button>
                    )}
                </span>
            </div>
            {(error || status.fetchError) && (
                <p role="alert" className="container mx-auto px-6 pb-2 text-red-300 whitespace-pre-wrap">{error ?? status.fetchError}</p>
            )}
        </div>
    );
};

export default StatusStrip;
