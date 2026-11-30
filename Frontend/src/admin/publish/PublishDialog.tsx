import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, ExternalLink, GitCommitHorizontal, Loader2, X } from 'lucide-react';
import {
    adminApi,
    AdminApiError,
    isTerminal,
    type LastPublish,
    type PreviewResponse,
    type PublishInput,
    type PublishResponse,
    type StatusResponse,
} from '../api';

interface Props {
    input: PublishInput;
    onDone: (published: boolean) => void;
}

type Phase =
    | { kind: 'loading' }
    | { kind: 'ready'; preview: PreviewResponse }
    | { kind: 'publishing'; preview: PreviewResponse }
    | { kind: 'failed'; preview: PreviewResponse; step?: string; message: string }
    | { kind: 'published'; preview: PreviewResponse; result: PublishResponse }
    | { kind: 'previewFailed'; message: string };

const show = (value: unknown): string => {
    if (value === null || value === undefined || value === '') return '—';
    if (Array.isArray(value)) return value.length ? value.join(', ') : '—';
    if (typeof value === 'string') return value;
    return JSON.stringify(value);
};

const DEPLOY_LABEL = { pushed: 'Pushed', building: 'Building…', ready: 'Ready', failed: 'Build failed', unknown: 'Deploy status unknown' } as const;

// Capture-phase key handling that stops propagation: the edit modal underneath also listens
// for Escape/Tab on window/document, and must not react while this dialog is on top.
const useDialogKeys = (ref: React.RefObject<HTMLDivElement | null>, onEscape: () => void) => {
    const escape = useRef(onEscape);
    useEffect(() => {
        escape.current = onEscape;
    });
    useEffect(() => {
        const opener = document.activeElement as HTMLElement | null;
        const node = ref.current;
        node?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                escape.current();
            } else if (e.key === 'Tab' && node) {
                e.stopPropagation();
                const els = Array.from(node.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, textarea'));
                if (!els.length) {
                    e.preventDefault();
                    return;
                }
                const first = els[0];
                const last = els[els.length - 1];
                const outside = !node.contains(document.activeElement);
                if (e.shiftKey && (document.activeElement === first || outside || document.activeElement === node)) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && (document.activeElement === last || outside)) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener('keydown', onKey, true);
        return () => {
            window.removeEventListener('keydown', onKey, true);
            if (opener && document.contains(opener)) opener.focus();
        };
    }, [ref]);
};

const PublishDialog: React.FC<Props> = ({ input, onDone }) => {
    const dialogRef = useRef<HTMLDivElement>(null);
    const [phase, setPhase] = useState<Phase>({ kind: 'loading' });
    const [message, setMessage] = useState('');
    const [deploy, setDeploy] = useState<LastPublish | null>(null);
    const [pulling, setPulling] = useState(false);

    const busy = phase.kind === 'publishing' || pulling;
    const published = phase.kind === 'published';

    const loadPreview = useCallback(async () => {
        setPhase({ kind: 'loading' });
        try {
            const preview = await adminApi.post<PreviewResponse>(`/content/${input.name}/preview`, {
                action: input.action,
                item: input.item,
                id: input.id,
            });
            setMessage(preview.defaultMessage);
            setPhase({ kind: 'ready', preview });
        } catch (err) {
            setPhase({ kind: 'previewFailed', message: err instanceof Error ? err.message : 'Could not preview the change' });
        }
    }, [input]);

    useEffect(() => {
        loadPreview();
    }, [loadPreview]);

    const close = useCallback(() => {
        if (!busy) onDone(published);
    }, [busy, onDone, published]);
    useDialogKeys(dialogRef, close);

    const confirm = async () => {
        if (phase.kind !== 'ready' && phase.kind !== 'failed') return;
        const { preview } = phase;
        setPhase({ kind: 'publishing', preview });
        try {
            const result = await adminApi.post<PublishResponse>(`/content/${input.name}/publish`, {
                action: input.action,
                item: input.item,
                id: input.id,
                message,
                baseHash: preview.baseHash,
            });
            setPhase({ kind: 'published', preview, result });
        } catch (err) {
            const e = err instanceof AdminApiError ? err : null;
            setPhase({ kind: 'failed', preview, step: e?.step, message: err instanceof Error ? err.message : 'Publish failed' });
        }
    };

    const pull = async () => {
        setPulling(true);
        try {
            await adminApi.post('/pull');
            await loadPreview();
        } catch (err) {
            if (phase.kind === 'failed') setPhase({ ...phase, step: 'pull', message: err instanceof Error ? err.message : 'Pull failed' });
        } finally {
            setPulling(false);
        }
    };

    // After publishing, follow the deploy via the server-held state (GET /status). Nothing
    // lives only in this component, so a page reload loses no information.
    const sha = phase.kind === 'published' ? phase.result.sha : null;
    useEffect(() => {
        if (!sha) return;
        let stop = false;
        let timer: ReturnType<typeof setTimeout>;
        const poll = async () => {
            try {
                const s = await adminApi.get<StatusResponse>('/status');
                if (stop) return;
                if (s.lastPublish?.sha === sha) setDeploy(s.lastPublish);
                if (s.lastPublish?.sha === sha && (!s.ghAvailable || isTerminal(s.lastPublish.deploy?.state))) return;
            } catch {
                /* keep trying */
            }
            if (!stop) timer = setTimeout(poll, 2500);
        };
        poll();
        return () => {
            stop = true;
            clearTimeout(timer);
        };
    }, [sha]);

    const preview = phase.kind === 'loading' || phase.kind === 'previewFailed' ? null : phase.preview;
    const errors = preview?.errors ?? [];
    const noChange = preview ? preview.changes.length === 0 : false;
    const canConfirm = (phase.kind === 'ready' || phase.kind === 'failed') && errors.length === 0 && !noChange && message.trim().length > 0;
    const verb = input.action === 'create' ? 'Add' : input.action === 'delete' ? 'Remove' : 'Update';

    return (
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="publish-title" className="fixed inset-0 z-[70] flex items-center justify-center p-4 focus:outline-none">
            <div className="absolute inset-0 bg-black/70" onClick={close} />
            <motion.div
                className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-gray-800 rounded-lg shadow-2xl border border-gray-700"
                initial={{ scale: 0.97, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.15 }}
            >
                <div className="flex items-center justify-between p-5 border-b border-gray-700">
                    <h2 id="publish-title" className="flex items-center gap-2 text-lg font-semibold text-white">
                        <GitCommitHorizontal className="h-5 w-5 text-indigo-400" aria-hidden="true" />
                        {published ? 'Published' : `${verb} ${input.name} item`}
                    </h2>
                    <button onClick={close} disabled={busy} aria-label="Close" className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-gray-700 disabled:opacity-40">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="p-5 space-y-5">
                    {phase.kind === 'loading' && (
                        <p role="status" className="flex items-center gap-2 text-gray-300">
                            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Checking the change…
                        </p>
                    )}

                    {phase.kind === 'previewFailed' && (
                        <p role="alert" className="rounded-lg border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100">{phase.message}</p>
                    )}

                    {preview && (
                        <>
                            <div className="overflow-x-auto rounded-lg border border-gray-700">
                                <table className="w-full text-sm">
                                    <thead className="bg-gray-900/60 text-gray-400 text-left">
                                        <tr>
                                            <th className="px-3 py-2 w-32">Field</th>
                                            <th className="px-3 py-2">Before</th>
                                            <th className="px-3 py-2">After</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {preview.changes.map((c) => (
                                            <tr key={c.field} className="border-t border-gray-700 align-top">
                                                <th scope="row" className="px-3 py-2 text-left font-medium text-gray-300">{c.field}</th>
                                                <td className="px-3 py-2 text-red-300 whitespace-pre-wrap break-words max-w-xs" data-testid={`before-${c.field}`}>{show(c.before)}</td>
                                                <td className="px-3 py-2 text-green-300 whitespace-pre-wrap break-words max-w-xs" data-testid={`after-${c.field}`}>{show(c.after)}</td>
                                            </tr>
                                        ))}
                                        {noChange && (
                                            <tr><td colSpan={3} className="px-3 py-4 text-center text-gray-400">No changes to publish.</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            {errors.length > 0 && (
                                <ul role="alert" className="rounded-lg border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100 list-disc list-inside space-y-1">
                                    {errors.map((e) => <li key={e}>{e}</li>)}
                                </ul>
                            )}

                            {!published && (
                                <div>
                                    <label htmlFor="commit-message" className="block text-sm font-medium text-gray-300 mb-1">Commit message</label>
                                    <input
                                        id="commit-message"
                                        value={message}
                                        onChange={(e) => setMessage(e.target.value)}
                                        disabled={busy}
                                        maxLength={2000}
                                        className="w-full bg-gray-900/60 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/50"
                                    />
                                    <p className="mt-1 text-xs text-gray-500">Commits only the changed content file (and any new image), then pushes to origin/main.</p>
                                </div>
                            )}
                        </>
                    )}

                    {phase.kind === 'failed' && (
                        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-950/60 p-3 text-sm text-red-100">
                            <p className="flex items-center gap-2 font-medium">
                                <AlertTriangle className="h-4 w-4 text-red-400" aria-hidden="true" />
                                Failed at step: <code className="rounded bg-black/30 px-1">{phase.step ?? 'unknown'}</code>
                            </p>
                            <p className="mt-2 whitespace-pre-wrap break-words">{phase.message}</p>
                            {phase.step === 'behind' && (
                                <button onClick={pull} disabled={pulling} className="mt-3 rounded-lg bg-indigo-500 px-3 py-1.5 text-white hover:bg-indigo-600 disabled:opacity-50">
                                    {pulling ? 'Pulling…' : 'Pull from origin'}
                                </button>
                            )}
                        </div>
                    )}

                    {phase.kind === 'published' && (
                        <div role="status" className="rounded-lg border border-green-500/40 bg-green-950/60 p-4 text-sm text-green-100 space-y-2">
                            <p className="flex items-center gap-2 font-medium">
                                <CheckCircle2 className="h-4 w-4 text-green-400" aria-hidden="true" />
                                Committed and pushed <code className="rounded bg-black/30 px-1">{phase.result.sha.slice(0, 7)}</code>
                            </p>
                            {phase.result.pushWarning && <p className="text-yellow-200">{phase.result.pushWarning}</p>}
                            <p data-testid="deploy-state">
                                {deploy?.deploy ? (
                                    <>
                                        {DEPLOY_LABEL[deploy.deploy.state]}
                                        {deploy.deploy.url && (
                                            <> · <a href={deploy.deploy.url} target="_blank" rel="noreferrer" className="underline">Vercel <ExternalLink className="inline h-3 w-3" aria-hidden="true" /></a></>
                                        )}
                                    </>
                                ) : (
                                    'Pushed. Vercel will build it shortly.'
                                )}
                            </p>
                            {phase.result.commitUrl && (
                                <a href={phase.result.commitUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 underline">
                                    View commit on GitHub <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </a>
                            )}
                        </div>
                    )}
                </div>

                <div className="flex justify-end gap-3 p-5 border-t border-gray-700">
                    {published ? (
                        <button onClick={() => onDone(true)} className="rounded-lg bg-indigo-500 px-4 py-2 text-white hover:bg-indigo-600">Done</button>
                    ) : (
                        <>
                            <button onClick={close} disabled={busy} className="rounded-lg bg-gray-700 px-4 py-2 text-gray-200 hover:bg-gray-600 disabled:opacity-50">Cancel</button>
                            <button onClick={confirm} disabled={!canConfirm} className="inline-flex items-center gap-2 rounded-lg bg-indigo-500 px-4 py-2 text-white hover:bg-indigo-600 disabled:opacity-50 disabled:cursor-not-allowed">
                                {phase.kind === 'publishing' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                                {phase.kind === 'publishing' ? 'Publishing…' : phase.kind === 'failed' ? 'Try again' : 'Commit & push'}
                            </button>
                        </>
                    )}
                </div>
            </motion.div>
        </div>
    );
};

export default PublishDialog;
