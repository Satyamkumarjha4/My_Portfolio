// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveConfig } from './config.ts';
import { createGit, type GitRunner } from './git.ts';
import { createAdmin, README_WORKFLOW, type Admin } from './publish.ts';
import { createHandler } from './plugin.ts';
import { git, makeRepos, type Repos } from './test-helpers.ts';

let repos: Repos;
beforeEach(() => {
  repos = makeRepos();
});
afterEach(() => repos.cleanup());

type Call = [string, string[]];
interface FakeGh {
  calls: Call[];
  exec: (file: string, args: string[]) => Promise<string>;
}

// A gh that answers like the real one. `runs` is what "gh run list" returns, one answer per call.
const fakeGh = (over: { available?: boolean; runs?: Array<{ databaseId: number; url: string } | null>; dispatchError?: string } = {}): FakeGh => {
  const calls: Call[] = [];
  const runs = [...(over.runs ?? [])];
  return {
    calls,
    exec: async (file, args) => {
      calls.push([file, args]);
      if (file !== 'gh') throw new Error(`unexpected executable ${file}`);
      if (args[0] === '--version') return 'gh version 2.50.0';
      if (args[0] === 'auth') {
        if (over.available === false) throw new Error('You are not logged into any GitHub hosts. Run gh auth login');
        return 'Logged in';
      }
      if (args[0] === 'run' && args[1] === 'list') {
        const next = runs.length > 1 ? runs.shift() : runs[0];
        return JSON.stringify(next ? [next] : []);
      }
      if (args[0] === 'workflow' && args[1] === 'run') {
        if (over.dispatchError) throw new Error(over.dispatchError);
        return '';
      }
      throw new Error(`unexpected gh call ${args.join(' ')}`);
    },
  };
};

// The test repos have a local bare "origin"; tell the admin it is on GitHub, for `remote get-url` only.
const asGitHub = (real: GitRunner): GitRunner => async (args, opts) =>
  args[0] === 'remote' && args[1] === 'get-url' ? { stdout: 'https://github.com/octo/demo.git\n', stderr: '', code: 0 } as Awaited<ReturnType<GitRunner>> : real(args, opts);

const adminFor = async (gh: FakeGh, remoteIsGitHub = true): Promise<Admin> => {
  const real = createGit(repos.work);
  const cfg = await resolveConfig({ frontendDir: repos.frontend, git: remoteIsGitHub ? asGitHub(real) : real });
  return createAdmin(cfg, { exec: gh.exec, watchDeploys: false, runPollMs: 0 });
};

const dispatches = (gh: FakeGh) => gh.calls.filter(([, a]) => a[0] === 'workflow');
const head = () => git(repos.work, 'rev-parse', 'HEAD');

describe('Refresh READMEs (gh workflow run readmes.yml)', () => {
  it('runs exactly `gh workflow run readmes.yml -R owner/repo --ref main`, as an argument list (no shell), and returns the new run\'s link', async () => {
    const gh = fakeGh({ runs: [{ databaseId: 1, url: 'https://github.com/octo/demo/actions/runs/1' }, { databaseId: 2, url: 'https://github.com/octo/demo/actions/runs/2' }] });
    const admin = await adminFor(gh);
    const result = await admin.refreshReadmes();
    expect(result).toEqual({
      started: true,
      command: 'gh workflow run readmes.yml',
      runUrl: 'https://github.com/octo/demo/actions/runs/2',
      workflowUrl: 'https://github.com/octo/demo/actions/workflows/readmes.yml',
    });
    expect(dispatches(gh)).toEqual([['gh', ['workflow', 'run', 'readmes.yml', '-R', 'octo/demo', '--ref', 'main']]]);
    expect(README_WORKFLOW).toBe('readmes.yml');
    // every call is gh, with an array of arguments
    for (const [file, args] of gh.calls) {
      expect(file).toBe('gh');
      expect(Array.isArray(args)).toBe(true);
      for (const a of args) expect(typeof a).toBe('string');
    }
  });

  it('checks gh first (installed, logged in) and looks at the latest run before and after starting one', async () => {
    const gh = fakeGh({ runs: [{ databaseId: 5, url: 'u5' }, { databaseId: 6, url: 'u6' }] });
    await (await adminFor(gh)).refreshReadmes();
    const names = gh.calls.map(([, a]) => a.slice(0, 2).join(' '));
    expect(names.slice(0, 2)).toEqual(['--version', 'auth status']);
    expect(names.indexOf('run list')).toBeLessThan(names.indexOf('workflow run'));
    expect(names.lastIndexOf('run list')).toBeGreaterThan(names.indexOf('workflow run'));
  });

  it('does not mistake the previous run for the new one: it waits until a different run is listed', async () => {
    const gh = fakeGh({ runs: [{ databaseId: 7, url: 'old' }, { databaseId: 7, url: 'old' }, { databaseId: 7, url: 'old' }, { databaseId: 8, url: 'new' }] });
    const result = await (await adminFor(gh)).refreshReadmes();
    expect(result.runUrl).toBe('new');
  });

  it('when the run is not listed in time it still says it started, and links the workflow page', async () => {
    const gh = fakeGh({ runs: [{ databaseId: 7, url: 'old' }] });
    const result = await (await adminFor(gh)).refreshReadmes();
    expect(result).toMatchObject({ started: true, runUrl: null, workflowUrl: 'https://github.com/octo/demo/actions/workflows/readmes.yml' });
  });

  it('copes with a repository that has never had a run (an empty list)', async () => {
    const gh = fakeGh({ runs: [null, { databaseId: 1, url: 'first' }] });
    expect((await (await adminFor(gh)).refreshReadmes()).runUrl).toBe('first');
  });

  it('without a working gh it starts nothing and gives the command to run by hand', async () => {
    const gh = fakeGh({ available: false });
    const result = await (await adminFor(gh)).refreshReadmes();
    expect(result.started).toBe(false);
    expect(result.command).toBe('gh workflow run readmes.yml');
    expect(result.reason).toMatch(/gh auth login/);
    expect(dispatches(gh)).toEqual([]);
  });

  it('asks about gh every time, so logging in and clicking again works', async () => {
    let loggedIn = false;
    const calls: Call[] = [];
    const exec = async (file: string, args: string[]) => {
      calls.push([file, args]);
      if (args[0] === 'auth' && !loggedIn) throw new Error('not logged in');
      if (args[0] === 'run') return '[]';
      return '';
    };
    const cfg = await resolveConfig({ frontendDir: repos.frontend, git: asGitHub(createGit(repos.work)) });
    const admin = createAdmin(cfg, { exec, watchDeploys: false, runPollMs: 0 });
    expect((await admin.refreshReadmes()).started).toBe(false);
    loggedIn = true;
    expect((await admin.refreshReadmes()).started).toBe(true);
  });

  it('a remote that is not on GitHub starts nothing and says so', async () => {
    const gh = fakeGh();
    const result = await (await adminFor(gh, false)).refreshReadmes();
    expect(result).toMatchObject({ started: false, command: 'gh workflow run readmes.yml' });
    expect(result.reason).toMatch(/not a GitHub repository/);
    expect(gh.calls).toEqual([]);
  });

  it('if gh cannot start the workflow (for example it is not on main yet), it says why and gives the command', async () => {
    const gh = fakeGh({ dispatchError: "Command failed: gh workflow run\ncould not find any workflows named readmes.yml\n" });
    const result = await (await adminFor(gh)).refreshReadmes();
    expect(result.started).toBe(false);
    expect(result.reason).toContain('could not find any workflows named readmes.yml');
    expect(result.command).toBe('gh workflow run readmes.yml');
    expect(result.workflowUrl).toBe('https://github.com/octo/demo/actions/workflows/readmes.yml');
  });

  it('changes nothing in the repository: no commit, no staged or modified files', async () => {
    const before = head();
    const gh = fakeGh({ runs: [{ databaseId: 1, url: 'a' }, { databaseId: 2, url: 'b' }] });
    await (await adminFor(gh)).refreshReadmes();
    expect(head()).toBe(before);
    expect(git(repos.work, 'status', '--porcelain')).toBe('');
  });
});

describe('the same one-at-a-time rule as publishing', () => {
  it('a second refresh while one is running is refused (409), and so is a publish', async () => {
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    const slow = fakeGh({ runs: [{ databaseId: 1, url: 'a' }, { databaseId: 2, url: 'b' }] });
    const exec = async (file: string, args: string[]) => {
      if (args[0] === 'workflow') await gate;
      return slow.exec(file, args);
    };
    const cfg = await resolveConfig({ frontendDir: repos.frontend, git: asGitHub(createGit(repos.work)) });
    const admin = createAdmin(cfg, { exec, watchDeploys: false, runPollMs: 0 });
    const first = admin.refreshReadmes();
    await vi.waitFor(() => expect(slow.calls.some(([, a]) => a[0] === 'run')).toBe(true));
    await expect(admin.refreshReadmes()).rejects.toMatchObject({ status: 409, step: 'busy' });
    await expect(admin.pull()).rejects.toMatchObject({ status: 409, step: 'busy' });
    release();
    expect((await first).started).toBe(true);
    // and the lock is free again afterwards
    expect((await admin.refreshReadmes()).started).toBe(true);
  });
})

describe('POST /__admin/api/refresh-readmes', () => {
  const request = (headers: Record<string, string>, method = 'POST', url = '/refresh-readmes') => {
    const chunks: string[] = [];
    const res = {
      statusCode: 0,
      headers: {} as Record<string, string>,
      setHeader(k: string, v: string) {
        this.headers[k] = v;
      },
      end(body?: string) {
        if (body) chunks.push(body);
      },
    };
    const req = { method, url, headers: { host: 'localhost:5173', ...headers }, socket: { remoteAddress: '127.0.0.1' } };
    return { req, res, body: () => JSON.parse(chunks.join('')) };
  };

  it('answers with the result when the request carries the admin header', async () => {
    const refresh = vi.fn(async () => ({ started: true, command: 'gh workflow run readmes.yml', runUrl: 'u', workflowUrl: 'w' }));
    const handler = createHandler(async () => ({ refreshReadmes: refresh }) as unknown as Admin);
    const { req, res, body } = request({ 'x-admin-request': '1' });
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(200);
    expect(body()).toEqual({ started: true, command: 'gh workflow run readmes.yml', runUrl: 'u', workflowUrl: 'w' });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it('is refused like every other admin call: no header, another origin, another host, a non-loopback connection', async () => {
    const refresh = vi.fn();
    const handler = createHandler(async () => ({ refreshReadmes: refresh }) as unknown as Admin);
    const cases: Array<[string, Record<string, string>, string?]> = [
      ['no header', {}],
      ['cross-origin', { 'x-admin-request': '1', origin: 'https://evil.example' }],
      ['rebinding host', { 'x-admin-request': '1', host: 'evil.example' }],
      ['a GET', { 'x-admin-request': '1' }, 'GET'],
    ];
    for (const [name, headers, method] of cases) {
      const { req, res } = request(headers, method);
      await handler(req as never, res as never);
      expect([403, 404], name).toContain(res.statusCode);
    }
    const { req, res } = request({ 'x-admin-request': '1' });
    (req.socket as { remoteAddress: string }).remoteAddress = '203.0.113.9';
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(403);
    expect(refresh).not.toHaveBeenCalled();
  });

  it('reports a busy lock as 409 with the step, like publishing does', async () => {
    const { AdminError } = await import('./errors.ts');
    const handler = createHandler(async () => ({ refreshReadmes: async () => { throw new AdminError('Another publish is already running', { status: 409, step: 'busy' }); } }) as unknown as Admin);
    const { req, res, body } = request({ 'x-admin-request': '1' });
    await handler(req as never, res as never);
    expect(res.statusCode).toBe(409);
    expect(body()).toMatchObject({ step: 'busy' });
  });
});
