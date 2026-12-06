import { execFile } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import type { ContentName } from '../src/content/schema.ts';
import { smallImageOf } from '../src/content/images.ts';
import { checkContent, imageRefsOf } from '../src/content/validate.ts';
import { repoPath, type AdminConfig } from './config.ts';
import { applyChange, contentFile, readContent, serialize, writeAtomic, type Action, type Item } from './content-store.ts';
import { guardProblems } from './content-check.ts';
import { checkMessage, defaultMessage, diffItems } from './diff.ts';
import { ghAvailable, parseGitHubRemote, watchDeploy, type DeployInfo, type Exec } from './deploy.ts';
import { AdminError, stepError } from './errors.ts';
import { GitCommandError } from './git.ts';

// Trailers added to every admin commit, so undo can find them (and skip ones already undone).
const PUBLISH_TRAILER = 'Admin-Publish';
const UNDO_TRAILER = 'Admin-Undo';

export interface ChangeRequest {
  action: Action;
  item?: Record<string, unknown>;
  id?: string;
}

export interface PublishRequest extends ChangeRequest {
  message: string;
  baseHash: string;
}

export interface LastPublish {
  kind: 'publish' | 'undo';
  ok: boolean;
  at: string;
  message: string;
  name?: ContentName;
  action?: Action;
  itemId?: string;
  sha?: string;
  commitUrl?: string | null;
  step?: string;
  error?: string;
  deploy?: DeployInfo | null;
}

export interface PublishResult {
  sha: string;
  commitUrl: string | null;
  paths: string[];
  pushWarning?: string;
}

export interface AdminOptions {
  exec?: Exec; // runs gh; defaults to execFile
  watchDeploys?: boolean; // default true
  deployIntervalMs?: number;
  // How long to wait between looks for the workflow run that "Refresh READMEs" started (tests set 0).
  runPollMs?: number;
}

export const README_WORKFLOW = 'readmes.yml';

export interface RefreshReadmesResult {
  started: boolean;
  // What to run by hand instead (shown when the button could not do it).
  command: string;
  // Why it did not start; absent when it did.
  reason?: string;
  // The run that started, when GitHub has listed it yet.
  runUrl?: string | null;
  // The workflow's page, as a fallback link.
  workflowUrl?: string | null;
}

const ACTIONS: readonly Action[] = ['create', 'update', 'delete'];
// Files of one record (site.json): it can be changed, not added to or removed.
const SINGLE_RECORD: readonly ContentName[] = ['site'];
const checkAction = (name: ContentName, action: unknown) => {
  if (!ACTIONS.includes(action as Action)) throw stepError('validate', 'action must be create, update or delete', 400);
  if (SINGLE_RECORD.includes(name) && action !== 'update') throw stepError('validate', `${name}.json holds one record: it can be changed, not added to or removed.`, 400);
};
const IN_PROGRESS: [string, string][] = [
  ['MERGE_HEAD', 'merge'],
  ['rebase-merge', 'rebase'],
  ['rebase-apply', 'rebase'],
  ['CHERRY_PICK_HEAD', 'cherry-pick'],
  ['REVERT_HEAD', 'revert'],
];

const defaultExec: Exec = (file, args) =>
  new Promise((resolve, reject) => {
    execFile(file, args, { timeout: 20_000, env: { ...process.env, GH_PROMPT_DISABLED: '1' } }, (err, stdout) =>
      err ? reject(err) : resolve(stdout)
    );
  });

// The files in public/photos/ a change to site.json stops using (a photo taken out of the hero, or a
// terminus photo replaced).
export const droppedPhotos = (before: Item, after: Item | null): string[] => {
  const photos = (item: Item | null) =>
    new Set(
      (item ? imageRefsOf('site', item) : [])
        .map(({ ref }) => decodeURIComponent(ref.split(/[?#]/)[0]))
        .filter((ref) => /^\/photos\/[\w.-]+\.webp$/.test(ref))
    );
  const still = photos(after);
  return [...photos(before)].filter((ref) => !still.has(ref));
};

const publicFileExists = (publicDir: string, ref: string) => {
  const clean = decodeURIComponent(ref.split(/[?#]/)[0]);
  const abs = path.resolve(publicDir, `.${clean}`);
  if (abs !== publicDir && !abs.startsWith(publicDir + path.sep)) return false;
  return fs.existsSync(abs) && fs.statSync(abs).isFile();
};

// Converts any failure into an AdminError that names the step.
const asStep = (step: string, err: unknown): AdminError => {
  if (err instanceof AdminError) return err;
  if (err instanceof GitCommandError) return stepError(step, err.message, 500, { command: `git ${err.args[0]}`, timedOut: err.timedOut });
  return stepError(step, err instanceof Error ? err.message : String(err));
};

export const createAdmin = (cfg: AdminConfig, opts: AdminOptions = {}) => {
  const { git } = cfg;
  const exec = opts.exec ?? cfg.exec ?? defaultExec;
  const remoteRef = `${cfg.remote}/${cfg.branch}`;
  let busy = false;
  let lastPublish: LastPublish | null = null;
  let stopWatch: (() => void) | null = null;
  let ghCache: boolean | null = null;

  const run = async (step: string, args: string[]) => {
    try {
      return await git(args);
    } catch (err) {
      throw asStep(step, err);
    }
  };
  const revParse = async (step: string, rev: string) => (await run(step, ['rev-parse', rev])).stdout.trim();

  // Mutex: the busy check and set happen synchronously, before the first await, so a
  // double-click's second request is refused immediately.
  const withLock = async <T>(fn: () => Promise<T>): Promise<T> => {
    if (busy) throw new AdminError('Another publish is already running', { status: 409, step: 'busy' });
    busy = true;
    try {
      return await fn();
    } finally {
      busy = false;
    }
  };

  const aheadBehind = async (step: string) => {
    const out = (await run(step, ['rev-list', '--left-right', '--count', `HEAD...${remoteRef}`])).stdout.trim();
    const [ahead, behind] = out.split(/\s+/).map(Number);
    return { ahead, behind };
  };

  const currentBranch = async (step: string) => (await run(step, ['rev-parse', '--abbrev-ref', 'HEAD'])).stdout.trim();

  const checkNoOperation = async (step: string) => {
    const gitDir = (await run(step, ['rev-parse', '--absolute-git-dir'])).stdout.trim();
    for (const [marker, label] of IN_PROGRESS) {
      if (fs.existsSync(path.join(gitDir, marker))) throw stepError(step, `A ${label} is in progress. Finish or abort it first.`, 409);
    }
  };

  // Every publish/undo starts here. `paths` must have no uncommitted changes.
  const preflight = async (paths: string[]) => {
    const branch = await currentBranch('preflight');
    if (branch !== cfg.branch) {
      throw stepError('preflight', `Not on branch ${cfg.branch} (currently ${branch === 'HEAD' ? 'a detached HEAD' : branch}).`, 409);
    }
    await checkNoOperation('preflight');
    await run('fetch', ['fetch', cfg.remote, cfg.branch]);
    const { ahead, behind } = await aheadBehind('preflight');
    if (behind > 0) {
      throw stepError('behind', `Local ${cfg.branch} is ${behind} commit(s) behind ${remoteRef}. Pull first.`, 409, { behind });
    }
    if (ahead > 0) {
      throw stepError(
        'preflight',
        `Local ${cfg.branch} has ${ahead} commit(s) that are not on ${remoteRef}. Push or reset them first, so only this change gets published.`,
        409,
        { ahead }
      );
    }
    if (paths.length) {
      const dirty = (await run('preflight', ['status', '--porcelain', '--', ...paths])).stdout.trimEnd();
      if (dirty) throw stepError('preflight', `These files have uncommitted changes. Commit or discard them first:\n${dirty}`, 409, { dirty });
    }
    return revParse('preflight', 'HEAD');
  };

  // Push, but if git reports an error, check whether the remote got the commit anyway
  // (e.g. the connection dropped after the server accepted it). If so, it is a success.
  const push = async (sha: string): Promise<string | undefined> => {
    try {
      await git(['push', cfg.remote, cfg.branch]);
      return undefined;
    } catch (err) {
      let remoteSha: string | null = null;
      try {
        remoteSha = (await git(['ls-remote', cfg.remote, `refs/heads/${cfg.branch}`])).stdout.split(/\s/)[0] || null;
      } catch {
        /* cannot tell: treat the push as failed */
      }
      if (remoteSha === sha) {
        await git(['update-ref', `refs/remotes/${remoteRef}`, sha]).catch(() => undefined);
        return `git push reported an error, but ${remoteRef} already has the commit: ${asStep('push', err).message}`;
      }
      throw asStep('push', err);
    }
  };

  // Undo a half-finished publish: drop our commit (only if it is the one on top of
  // headBefore), unstage only our paths (other staged WIP stays staged), restore the files.
  const rollback = async (cause: unknown, step: string, headBefore: string, paths: string[], originals: Map<string, Buffer | null>) => {
    const problems: string[] = [];
    try {
      const head = (await git(['rev-parse', 'HEAD'])).stdout.trim();
      if (head !== headBefore) {
        const parent = (await git(['rev-parse', 'HEAD^'])).stdout.trim();
        if (parent === headBefore) await git(['reset', '--soft', headBefore]);
        else problems.push(`HEAD moved unexpectedly (${head}); not resetting it`);
      }
    } catch (err) {
      problems.push(`reset failed: ${asStep('rollback', err).message}`);
    }
    try {
      // `reset -- <paths>` unstages only these paths and tolerates ones that were never staged.
      await git(['reset', '-q', '--', ...paths]);
    } catch (err) {
      problems.push(`unstage failed: ${asStep('rollback', err).message}`);
    }
    for (const [file, bytes] of originals) {
      try {
        if (bytes === null) await fsp.rm(file, { force: true });
        else await writeAtomic(file, bytes);
      } catch (err) {
        problems.push(`restoring ${path.basename(file)} failed: ${(err as Error).message}`);
      }
    }
    const base = asStep(step, cause);
    const message = problems.length ? `${base.message}\nRollback incomplete: ${problems.join('; ')}` : `${base.message}\n(Your files were restored; nothing was published.)`;
    return new AdminError(message, {
      status: base.status,
      step: base.step ?? step,
      details: { ...base.details, rolledBack: problems.length === 0, rollbackProblems: problems },
    });
  };

  // Commits exactly `paths` (pathspec form: other staged/unstaged changes are left alone), pushes,
  // and rolls everything back if any step fails.
  const commitAndPush = async (message: string, trailers: string[], paths: string[], headBefore: string, originals: Map<string, Buffer | null>) => {
    let step = 'commit';
    try {
      await git(['add', '--', ...paths]);
      const args = ['commit', '-m', message, ...trailers.flatMap((t) => ['-m', t]), '--', ...paths];
      await git(args);
      const sha = (await git(['rev-parse', 'HEAD'])).stdout.trim();
      step = 'push';
      const pushWarning = await push(sha);
      return { sha, pushWarning };
    } catch (err) {
      throw await rollback(err, step, headBefore, paths, originals);
    }
  };

  const gh = async () => {
    if (ghCache === null) ghCache = await ghAvailable(exec);
    return ghCache;
  };

  const githubRepo = async () => {
    try {
      return parseGitHubRemote((await git(['remote', 'get-url', cfg.remote])).stdout.trim());
    } catch {
      return null;
    }
  };

  const startDeployWatch = async (sha: string) => {
    stopWatch?.();
    stopWatch = null;
    const repo = await githubRepo();
    const record = lastPublish;
    if (!record) return;
    if (opts.watchDeploys === false || !repo || !(await gh())) {
      record.deploy = null;
      return;
    }
    stopWatch = watchDeploy({
      exec,
      owner: repo.owner,
      repo: repo.repo,
      sha,
      intervalMs: opts.deployIntervalMs,
      onUpdate: (info) => {
        if (lastPublish === record) record.deploy = info;
      },
    });
  };

  const commitUrl = async (sha: string) => {
    const repo = await githubRepo();
    return repo ? `https://github.com/${repo.owner}/${repo.repo}/commit/${sha}` : null;
  };

  const record = (entry: Omit<LastPublish, 'at'>) => {
    lastPublish = { ...entry, at: new Date().toISOString() };
    return lastPublish;
  };

  const validateAgainstFile = (name: ContentName, next: Item[]) =>
    checkContent(name, next, (ref) => publicFileExists(cfg.publicDir, ref));

  return {
    config: cfg,

    async read(name: ContentName) {
      const { items, baseHash } = await readContent(cfg.contentDir, name);
      return { items, baseHash };
    },

    async preview(name: ContentName, req: ChangeRequest) {
      checkAction(name, req.action);
      const { items, baseHash } = await readContent(cfg.contentDir, name);
      const change = applyChange(name, items, req, () => '(generated on publish)');
      // The content guard, field by field, before the shape: the first thing to fix.
      const guard = change.after ? guardProblems(change.after) : [];
      return {
        before: change.before,
        after: change.after,
        changes: diffItems(name, change.before, change.after),
        defaultMessage: defaultMessage(name, req.action, change.after ?? change.before),
        errors: [...guard, ...validateAgainstFile(name, change.next)],
        baseHash,
      };
    },

    publish(name: ContentName, req: PublishRequest): Promise<PublishResult> {
      return withLock(async () => {
        try {
          checkAction(name, req.action);
          const messageProblem = checkMessage(req.message);
          if (messageProblem) throw stepError('validate', messageProblem, 400);
          if (typeof req.baseHash !== 'string') throw stepError('validate', 'baseHash is required (reload the page)', 400);

          const file = contentFile(cfg.contentDir, name);
          const rel = repoPath(cfg, file);
          const headBefore = await preflight([rel]);

          const { raw, items, baseHash } = await readContent(cfg.contentDir, name);
          if (req.baseHash !== baseHash) {
            throw stepError('preflight', `${name}.json changed since you opened it. Reload and make the change again.`, 409);
          }
          const change = applyChange(name, items, req);
          // The content guard (the build's list), on everything this change writes, and on its message.
          const refused = [...(change.after ? guardProblems(change.after) : []), ...guardProblems(req.message, 'commit message')];
          if (refused.length) throw stepError('guard', `Not saved:\n${refused.join('\n')}`, 422, { errors: refused });
          const errors = validateAgainstFile(name, change.next);
          if (errors.length) throw stepError('validate', `Validation failed:\n${errors.join('\n')}`, 422, { errors });
          const nextRaw = serialize(change.next);
          if (nextRaw === raw.toString('utf8')) throw stepError('validate', 'Nothing changed.', 422);

          // Images this item points at (including screenshots and the architecture figure, and the
          // small copy beside a case file's picture) that are new or modified get committed with it.
          const images: string[] = [];
          const refs = (change.after ? imageRefsOf(name, change.after) : []).flatMap(({ ref }) => [ref, smallImageOf(ref)]);
          for (const ref of refs) {
            if (!ref?.startsWith('/')) continue;
            const imgRel = repoPath(cfg, path.join(cfg.publicDir, decodeURIComponent(ref.split(/[?#]/)[0])));
            if (images.includes(imgRel)) continue;
            if ((await run('preflight', ['status', '--porcelain', '--', imgRel])).stdout.trim()) images.push(imgRel);
          }
          // A photo taken out of the home page (site.json) is deleted from public/photos/ with it, so
          // it is no longer served.
          const dropped = name === 'site' && change.before ? droppedPhotos(change.before, change.after) : [];
          const originals = new Map<string, Buffer | null>([[file, raw]]);
          for (const ref of dropped) {
            const abs = path.join(cfg.publicDir, ref);
            if (!fs.existsSync(abs)) continue;
            originals.set(abs, await fsp.readFile(abs));
            const imgRel = repoPath(cfg, abs);
            if ((await run('preflight', ['ls-files', '--', imgRel])).stdout.trim()) images.push(imgRel);
          }
          const paths = [rel, ...images];

          try {
            await writeAtomic(file, nextRaw);
            for (const ref of dropped) await fsp.rm(path.join(cfg.publicDir, ref), { force: true });
          } catch (err) {
            throw await rollback(err, 'write', headBefore, paths, originals);
          }
          const { sha, pushWarning } = await commitAndPush(
            req.message.trim(),
            [`${PUBLISH_TRAILER}: ${name}/${change.id}`],
            paths,
            headBefore,
            originals
          );

          const url = await commitUrl(sha);
          record({ kind: 'publish', ok: true, message: req.message.trim(), name, action: req.action, itemId: change.id, sha, commitUrl: url });
          await startDeployWatch(sha);
          return { sha, commitUrl: url, paths, pushWarning };
        } catch (err) {
          const e = asStep('publish', err);
          record({ kind: 'publish', ok: false, message: req.message, name, action: req.action, step: e.step, error: e.message });
          throw e;
        }
      });
    },

    // Reverts the newest admin publish that has not been undone, by restoring its files from
    // the parent commit and committing only those paths (git revert would refuse, or sweep in
    // unrelated staged changes, when the index is not clean).
    undoLast(): Promise<PublishResult> {
      return withLock(async () => {
        try {
          const log = (
            await run('undo', [
              'log',
              '-n',
              '300',
              `--format=%H%x1f%s%x1f%(trailers:key=${PUBLISH_TRAILER},valueonly)%x1f%(trailers:key=${UNDO_TRAILER},valueonly)%x1e`,
            ])
          ).stdout;
          const undone = new Set<string>();
          let target: { sha: string; subject: string } | null = null;
          for (const rec of log.split('\x1e')) {
            const [sha, subject, publishTrailer, undoTrailer] = rec.replace(/^\n/, '').split('\x1f');
            if (!sha) continue;
            for (const s of (undoTrailer ?? '').split('\n')) if (s.trim()) undone.add(s.trim());
            if ((publishTrailer ?? '').trim() && !undone.has(sha.trim())) {
              target = { sha: sha.trim(), subject };
              break;
            }
          }
          if (!target) throw stepError('undo', 'There is no admin publish to undo.', 404);

          const files = (await run('undo', ['diff-tree', '--no-commit-id', '--name-status', '--no-renames', '-r', target.sha])).stdout
            .split('\n')
            .filter(Boolean)
            .map((line) => {
              const [status, ...rest] = line.split('\t');
              return { status, rel: rest.join('\t') };
            });
          const paths = files.map((f) => f.rel);
          const headBefore = await preflight(paths);
          const later = (await run('undo', ['log', '--format=%H', `${target.sha}..HEAD`, '--', ...paths])).stdout.trim();
          if (later) throw stepError('undo', 'Those files changed after that publish, so it cannot be undone automatically.', 409);

          const originals = new Map<string, Buffer | null>();
          try {
            for (const { status, rel } of files) {
              const abs = path.join(cfg.repoRoot, rel);
              originals.set(abs, fs.existsSync(abs) ? await fsp.readFile(abs) : null);
              if (status === 'A') await fsp.rm(abs, { force: true });
              else {
                const { bytes } = await git(['show', `${target.sha}^:${rel}`], { binary: true });
                await fsp.mkdir(path.dirname(abs), { recursive: true });
                await writeAtomic(abs, bytes ?? Buffer.alloc(0));
              }
            }
          } catch (err) {
            throw await rollback(err, 'write', headBefore, paths, originals);
          }

          const message = `Revert "${target.subject}"`;
          const { sha, pushWarning } = await commitAndPush(
            message,
            [`This reverts commit ${target.sha}.`, `${UNDO_TRAILER}: ${target.sha}`],
            paths,
            headBefore,
            originals
          );
          const url = await commitUrl(sha);
          record({ kind: 'undo', ok: true, message, sha, commitUrl: url });
          await startDeployWatch(sha);
          return { sha, commitUrl: url, paths, pushWarning };
        } catch (err) {
          const e = asStep('undo', err);
          record({ kind: 'undo', ok: false, message: 'Undo last publish', step: e.step, error: e.message });
          throw e;
        }
      });
    },

    // Starts the "Refresh READMEs" GitHub workflow with `gh workflow run readmes.yml`, run through
    // execFile (no shell) like every other gh call, behind the same request guard and the same
    // one-at-a-time lock as publishing. It changes nothing locally: the workflow commits to main on
    // GitHub, and this checkout has to be pulled afterwards. Without a working gh it starts nothing
    // and returns the command to run by hand.
    refreshReadmes(): Promise<RefreshReadmesResult> {
      return withLock(async () => {
        const command = `gh workflow run ${README_WORKFLOW}`;
        const repo = await githubRepo();
        // Asked afresh each time (not cached): the user may have just run "gh auth login".
        if (!repo || !(await ghAvailable(exec))) {
          return { started: false, command, reason: !repo ? `The ${cfg.remote} remote is not a GitHub repository.` : 'The GitHub CLI (gh) is not installed or not logged in. Run "gh auth login".' };
        }
        const target = `${repo.owner}/${repo.repo}`;
        const workflowUrl = `https://github.com/${target}/actions/workflows/${README_WORKFLOW}`;
        const latestRun = async (): Promise<{ id: number; url: string } | null> => {
          try {
            const out = await exec('gh', ['run', 'list', '--workflow', README_WORKFLOW, '-R', target, '--limit', '1', '--json', 'databaseId,url']);
            const [run] = JSON.parse(out) as { databaseId?: number; url?: string }[];
            return run && typeof run.databaseId === 'number' && typeof run.url === 'string' ? { id: run.databaseId, url: run.url } : null;
          } catch {
            return null;
          }
        };
        const before = await latestRun();
        try {
          await exec('gh', ['workflow', 'run', README_WORKFLOW, '-R', target, '--ref', cfg.branch]);
        } catch (err) {
          return { started: false, command, reason: (err instanceof Error ? err.message : String(err)).trim(), workflowUrl };
        }
        // The new run takes a moment to be listed.
        for (let attempt = 0; attempt < 5; attempt++) {
          await new Promise((r) => setTimeout(r, opts.runPollMs ?? 2000));
          const run = await latestRun();
          if (run && run.id !== before?.id) return { started: true, command, runUrl: run.url, workflowUrl };
        }
        return { started: true, command, runUrl: null, workflowUrl };
      });
    },

    pull() {
      return withLock(async () => {
        const branch = await currentBranch('pull');
        if (branch !== cfg.branch) throw stepError('pull', `Not on branch ${cfg.branch}.`, 409);
        await checkNoOperation('pull');
        await run('pull', ['pull', '--ff-only', cfg.remote, cfg.branch]);
        return aheadBehind('pull');
      });
    },

    async status({ fetch = false } = {}) {
      const branch = await currentBranch('status');
      let fetchError: string | null = null;
      if (fetch) {
        try {
          await git(['fetch', cfg.remote, cfg.branch]);
        } catch (err) {
          fetchError = asStep('fetch', err).message;
        }
      }
      let counts: { ahead: number; behind: number } | null = null;
      try {
        counts = await aheadBehind('status');
      } catch {
        counts = null;
      }
      const dirtyContent = (await run('status', ['status', '--porcelain', '--', repoPath(cfg, cfg.contentDir)])).stdout
        .split('\n')
        .filter(Boolean);
      return {
        branch,
        expectedBranch: cfg.branch,
        ahead: counts?.ahead ?? null,
        behind: counts?.behind ?? null,
        fetchError,
        dirtyContent,
        busy,
        lastPublish,
        ghAvailable: await gh(),
      };
    },

    getLastPublish: () => lastPublish,
    stop: () => stopWatch?.(),
  };
};

export type Admin = ReturnType<typeof createAdmin>;
