// Deploy status for a pushed commit. Vercel reports on GitHub either as a commit status
// (`commits/{sha}/status`) or as a check run (`commits/{sha}/check-runs`), depending on how
// the integration is set up, so both are polled and whichever has a Vercel entry wins.
// State lives on the server (the caller's onUpdate stores it), so a page reload loses nothing.

export type DeployState = 'pushed' | 'building' | 'ready' | 'failed' | 'unknown';

export interface DeployInfo {
  state: DeployState;
  url: string | null;
  updatedAt: string;
}

export const TERMINAL: ReadonlySet<DeployState> = new Set(['ready', 'failed', 'unknown']);

const VERCEL = /vercel/i;

export const parseGitHubRemote = (url: string): { owner: string; repo: string } | null => {
  const m =
    /^https?:\/\/(?:[^@/]+@)?github\.com\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim()) ??
    /^(?:ssh:\/\/)?git@github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(url.trim());
  return m ? { owner: m[1], repo: m[2] } : null;
};

interface CombinedStatus {
  statuses?: { context?: string; state?: string; target_url?: string | null }[];
}

interface CheckRuns {
  check_runs?: {
    name?: string;
    status?: string;
    conclusion?: string | null;
    details_url?: string | null;
    app?: { slug?: string; name?: string } | null;
  }[];
}

type Found = { state: DeployState; url: string | null } | null;

// Commit-status API: state is pending | success | failure | error.
export const fromCombinedStatus = (json: CombinedStatus): Found => {
  const entry = json.statuses?.find((s) => VERCEL.test(s.context ?? ''));
  if (!entry) return null;
  const state: DeployState =
    entry.state === 'success' ? 'ready' : entry.state === 'failure' || entry.state === 'error' ? 'failed' : 'building';
  return { state, url: entry.target_url ?? null };
};

// Check-runs API: status is queued | in_progress | completed (+ conclusion).
export const fromCheckRuns = (json: CheckRuns): Found => {
  const run = json.check_runs?.find((r) => VERCEL.test(r.name ?? '') || VERCEL.test(r.app?.slug ?? '') || VERCEL.test(r.app?.name ?? ''));
  if (!run) return null;
  let state: DeployState = 'building';
  if (run.status === 'completed') {
    state = run.conclusion === 'success' ? 'ready' : run.conclusion === 'neutral' || run.conclusion === 'skipped' ? 'unknown' : 'failed';
  }
  return { state, url: run.details_url ?? null };
};

export type Exec = (file: string, args: string[]) => Promise<string>;

export const ghAvailable = async (exec: Exec): Promise<boolean> => {
  try {
    await exec('gh', ['--version']);
    await exec('gh', ['auth', 'status']);
    return true;
  } catch {
    return false;
  }
};

// One poll: asks both endpoints, prefers the commit status when both have a Vercel entry.
export const pollOnce = async (exec: Exec, owner: string, repo: string, sha: string): Promise<Found> => {
  const get = async (endpoint: string) => {
    try {
      return JSON.parse(await exec('gh', ['api', `repos/${owner}/${repo}/commits/${sha}/${endpoint}`]));
    } catch {
      return {};
    }
  };
  const [status, checks] = await Promise.all([get('status'), get('check-runs')]);
  return fromCombinedStatus(status) ?? fromCheckRuns(checks);
};

export interface WatchOptions {
  exec: Exec;
  owner: string;
  repo: string;
  sha: string;
  onUpdate: (info: DeployInfo) => void;
  intervalMs?: number;
  timeoutMs?: number;
  now?: () => number;
}

// Polls until a terminal state or the timeout ("unknown"). Returns a stop function.
export const watchDeploy = ({ exec, owner, repo, sha, onUpdate, intervalMs = 5000, timeoutMs = 15 * 60_000, now = Date.now }: WatchOptions) => {
  const started = now();
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last: DeployState = 'pushed';
  onUpdate({ state: 'pushed', url: null, updatedAt: new Date().toISOString() });

  const tick = async () => {
    if (stopped) return;
    const result = await pollOnce(exec, owner, repo, sha);
    if (stopped) return;
    if (result && (result.state !== last || result.url)) {
      last = result.state;
      onUpdate({ ...result, updatedAt: new Date().toISOString() });
    }
    if (TERMINAL.has(last)) return;
    if (now() - started >= timeoutMs) {
      onUpdate({ state: 'unknown', url: null, updatedAt: new Date().toISOString() });
      return;
    }
    timer = setTimeout(tick, intervalMs);
    timer.unref?.();
  };
  timer = setTimeout(tick, Math.min(intervalMs, 2000));
  timer.unref?.();
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
};
