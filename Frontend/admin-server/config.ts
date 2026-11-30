import path from 'node:path';
import { createGit, DEFAULT_TIMEOUTS, type GitRunner, type GitTimeouts } from './git.ts';

export interface AdminConfig {
  repoRoot: string; // git top-level directory
  contentDir: string; // absolute path of src/content
  publicDir: string; // absolute path of public/
  branch: string;
  remote: string;
  git: GitRunner;
  // Runs other executables (gh). Injectable for tests.
  exec?: (file: string, args: string[]) => Promise<string>;
}

export interface ConfigOptions {
  frontendDir: string;
  branch?: string;
  remote?: string;
  timeouts?: GitTimeouts;
  git?: GitRunner;
}

export const resolveConfig = async ({ frontendDir, branch = 'main', remote = 'origin', timeouts = DEFAULT_TIMEOUTS, git }: ConfigOptions): Promise<AdminConfig> => {
  const probe = git ?? createGit(frontendDir, timeouts);
  const repoRoot = (await probe(['rev-parse', '--show-toplevel'])).stdout.trim();
  return {
    repoRoot,
    contentDir: path.join(frontendDir, 'src', 'content'),
    publicDir: path.join(frontendDir, 'public'),
    branch,
    remote,
    git: git ?? createGit(repoRoot, timeouts),
  };
};

// Repo-relative, forward-slash path for git pathspecs.
export const repoPath = (cfg: AdminConfig, abs: string) => path.relative(cfg.repoRoot, abs).split(path.sep).join('/');
