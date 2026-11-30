// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fromCheckRuns, fromCombinedStatus, ghAvailable, parseGitHubRemote, pollOnce, watchDeploy, type DeployInfo, type Exec } from './deploy.ts';

describe('parseGitHubRemote', () => {
  it('handles https, ssh and scp-style remotes', () => {
    const expected = { owner: 'Satyamkumarjha4', repo: 'My_Portfolio' };
    expect(parseGitHubRemote('https://github.com/Satyamkumarjha4/My_Portfolio.git')).toEqual(expected);
    expect(parseGitHubRemote('https://github.com/Satyamkumarjha4/My_Portfolio')).toEqual(expected);
    expect(parseGitHubRemote('git@github.com:Satyamkumarjha4/My_Portfolio.git')).toEqual(expected);
    expect(parseGitHubRemote('ssh://git@github.com/Satyamkumarjha4/My_Portfolio.git')).toEqual(expected);
    expect(parseGitHubRemote('https://gitlab.com/a/b.git')).toBeNull();
  });
});

describe('combined status shape (commits/{sha}/status)', () => {
  const status = (state: string, extra = {}) => ({ statuses: [{ context: 'ci/other', state: 'success' }, { context: 'Vercel – portfolio', state, target_url: 'https://vercel.com/x/d1', ...extra }] });
  it('maps pending/success/failure/error', () => {
    expect(fromCombinedStatus(status('pending'))).toEqual({ state: 'building', url: 'https://vercel.com/x/d1' });
    expect(fromCombinedStatus(status('success'))).toEqual({ state: 'ready', url: 'https://vercel.com/x/d1' });
    expect(fromCombinedStatus(status('failure'))?.state).toBe('failed');
    expect(fromCombinedStatus(status('error'))?.state).toBe('failed');
  });
  it('ignores non-Vercel statuses and empty responses', () => {
    expect(fromCombinedStatus({ statuses: [{ context: 'ci/other', state: 'success' }] })).toBeNull();
    expect(fromCombinedStatus({})).toBeNull();
  });
});

describe('check-runs shape (commits/{sha}/check-runs)', () => {
  const run = (status: string, conclusion: string | null) => ({ check_runs: [{ name: 'lint', status: 'completed', conclusion: 'success' }, { name: 'Vercel', status, conclusion, details_url: 'https://vercel.com/x/d2', app: { slug: 'vercel' } }] });
  it('maps queued, in_progress and completed conclusions', () => {
    expect(fromCheckRuns(run('queued', null))?.state).toBe('building');
    expect(fromCheckRuns(run('in_progress', null))?.state).toBe('building');
    expect(fromCheckRuns(run('completed', 'success'))).toEqual({ state: 'ready', url: 'https://vercel.com/x/d2' });
    for (const c of ['failure', 'cancelled', 'timed_out', 'action_required']) expect(fromCheckRuns(run('completed', c))?.state).toBe('failed');
    expect(fromCheckRuns(run('completed', 'skipped'))?.state).toBe('unknown');
  });
  it('matches on the app slug too, and ignores other check runs', () => {
    expect(fromCheckRuns({ check_runs: [{ name: 'Deploy preview', status: 'completed', conclusion: 'success', app: { slug: 'vercel' } }] })?.state).toBe('ready');
    expect(fromCheckRuns({ check_runs: [{ name: 'lint', status: 'completed', conclusion: 'success' }] })).toBeNull();
  });
});

const fakeExec = (responses: Record<string, unknown>): Exec & { calls: string[] } => {
  const calls: string[] = [];
  const fn = (async (_file: string, args: string[]) => {
    calls.push(args.join(' '));
    const key = Object.keys(responses).find((k) => args.join(' ').endsWith(k));
    if (!key) throw new Error('not found');
    const value = responses[key];
    if (value instanceof Error) throw value;
    return JSON.stringify(value);
  }) as Exec & { calls: string[] };
  fn.calls = calls;
  return fn;
};

describe('pollOnce', () => {
  it('asks both endpoints and uses whichever has a Vercel entry', async () => {
    const onlyChecks = fakeExec({ '/status': { statuses: [] }, '/check-runs': { check_runs: [{ name: 'Vercel', status: 'completed', conclusion: 'success', details_url: 'u' }] } });
    expect(await pollOnce(onlyChecks, 'o', 'r', 'abc')).toEqual({ state: 'ready', url: 'u' });
    expect(onlyChecks.calls).toEqual(['api repos/o/r/commits/abc/status', 'api repos/o/r/commits/abc/check-runs']);

    const onlyStatus = fakeExec({ '/status': { statuses: [{ context: 'Vercel', state: 'pending', target_url: 's' }] }, '/check-runs': { check_runs: [] } });
    expect(await pollOnce(onlyStatus, 'o', 'r', 'abc')).toEqual({ state: 'building', url: 's' });
  });
  it('survives one endpoint failing, and returns null when neither has Vercel', async () => {
    const oneFails = fakeExec({ '/status': new Error('HTTP 404'), '/check-runs': { check_runs: [{ name: 'Vercel', status: 'in_progress' }] } });
    expect((await pollOnce(oneFails, 'o', 'r', 'abc'))?.state).toBe('building');
    expect(await pollOnce(fakeExec({}), 'o', 'r', 'abc')).toBeNull();
  });
});

describe('ghAvailable', () => {
  it('needs both the binary and a logged-in session', async () => {
    expect(await ghAvailable(fakeExec({ '--version': {}, 'auth status': {} }))).toBe(true);
    expect(await ghAvailable(fakeExec({ '--version': {} }))).toBe(false);
    expect(await ghAvailable(fakeExec({}))).toBe(false);
  });
});

describe('watchDeploy', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('reports pushed, then building, then ready and stops polling', async () => {
    const seq = [{ statuses: [] }, { statuses: [{ context: 'Vercel', state: 'pending', target_url: 'u1' }] }, { statuses: [{ context: 'Vercel', state: 'success', target_url: 'u2' }] }];
    let i = 0;
    const exec: Exec = async (_f, args) => (args[1].endsWith('/status') ? JSON.stringify(seq[Math.min(i++, seq.length - 1)]) : '{}');
    const updates: DeployInfo[] = [];
    watchDeploy({ exec, owner: 'o', repo: 'r', sha: 'abc', intervalMs: 1000, onUpdate: (u) => updates.push(u) });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(updates.map((u) => u.state)).toEqual(['pushed', 'building', 'ready']);
    expect(updates.at(-1)?.url).toBe('u2');
    const calls = i;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(i).toBe(calls);
  });

  it('gives up with "unknown" when Vercel never reports', async () => {
    const exec: Exec = async () => '{}';
    const updates: DeployInfo[] = [];
    watchDeploy({ exec, owner: 'o', repo: 'r', sha: 'abc', intervalMs: 1000, timeoutMs: 5000, onUpdate: (u) => updates.push(u) });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(updates.map((u) => u.state)).toEqual(['pushed', 'unknown']);
  });

  it('stop() ends polling', async () => {
    let calls = 0;
    const exec: Exec = async () => { calls++; return '{}'; };
    const stop = watchDeploy({ exec, owner: 'o', repo: 'r', sha: 'abc', intervalMs: 1000, onUpdate: () => undefined });
    await vi.advanceTimersByTimeAsync(3000);
    stop();
    const seen = calls;
    await vi.advanceTimersByTimeAsync(10_000);
    expect(calls).toBe(seen);
  });
});
