import { execFile } from 'node:child_process';

// Thin wrapper around the git CLI. Arguments are always passed as an array to execFile,
// never through a shell, because some of them (commit messages) are user input.

export interface GitResult {
  stdout: string;
  stderr: string;
}

export interface GitOptions {
  timeoutMs?: number;
  // Return raw bytes (for `git show <rev>:<path>` of binary files).
  binary?: boolean;
}

export type GitRunner = (args: string[], opts?: GitOptions) => Promise<GitResult & { bytes?: Buffer }>;

export class GitCommandError extends Error {
  readonly args: string[];
  readonly stderr: string;
  readonly timedOut: boolean;

  constructor(args: string[], stderr: string, timedOut: boolean) {
    super(timedOut ? 'git timed out (credential prompt?)' : stderr.trim() || `git ${args[0]} failed`);
    this.name = 'GitCommandError';
    this.args = args;
    this.stderr = stderr;
    this.timedOut = timedOut;
  }
}

export interface GitTimeouts {
  network: number; // fetch, pull, push, ls-remote
  local: number;
}

export const DEFAULT_TIMEOUTS: GitTimeouts = { network: 60_000, local: 15_000 };
const NETWORK_COMMANDS = new Set(['fetch', 'pull', 'push', 'ls-remote']);

export const createGit = (cwd: string, timeouts: GitTimeouts = DEFAULT_TIMEOUTS): GitRunner => (args, opts = {}) =>
  new Promise((resolve, reject) => {
    const timeout = opts.timeoutMs ?? (NETWORK_COMMANDS.has(args[0]) ? timeouts.network : timeouts.local);
    execFile(
      'git',
      args,
      {
        cwd,
        timeout,
        killSignal: 'SIGKILL',
        maxBuffer: 20 * 1024 * 1024,
        encoding: 'buffer',
        // Never block on an interactive prompt (credentials, editor); C locale for stable output.
        env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_EDITOR: 'true', LC_ALL: 'C' },
      },
      (err, stdout, stderr) => {
        const out = stdout.toString('utf8');
        const errText = stderr.toString('utf8');
        if (err) {
          const timedOut = Boolean((err as NodeJS.ErrnoException & { killed?: boolean }).killed);
          reject(new GitCommandError(args, errText || err.message, timedOut));
          return;
        }
        resolve({ stdout: out, stderr: errText, bytes: opts.binary ? stdout : undefined });
      }
    );
  });
