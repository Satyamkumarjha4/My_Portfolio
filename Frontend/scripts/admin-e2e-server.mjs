// The dev server with the admin, for the admin's end-to-end test (e2e/admin.spec.ts), on a throwaway
// copy of the repository: the admin commits and pushes for real, so it must never see this checkout.
//
// The copy is the working tree as it is (the files git tracks or would track, edits included), in a
// new folder in the system's temp folder, committed as one "seed" commit on a branch "main", with
// a bare repository beside it as its "origin". Nothing points at GitHub, so nothing is pushed anywhere
// else. node_modules is linked, not copied. The copy is deleted when the server stops.
//
//   node scripts/admin-e2e-server.mjs --port 4318
//
// Where the copy is goes to node_modules/.cache/admin-e2e.json, for the test to look at the files.
// No credentials are involved: the admin has no login, it answers this machine only (admin-server/guard.ts).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const frontend = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const portArg = process.argv.indexOf('--port');
const port = portArg !== -1 ? Number(process.argv[portArg + 1]) : 4318;
const STATE_FILE = path.join(frontend, 'node_modules/.cache/admin-e2e.json');

// Every run's copy is in one folder. Playwright may stop this server with SIGKILL, before it can tidy
// up: a copy whose server is no longer running is deleted when the next one starts.
const base = path.join(os.tmpdir(), 'portfolio-admin-e2e');
fs.mkdirSync(base, { recursive: true });
const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};
for (const old of fs.readdirSync(base)) {
  const pid = Number(fs.readFileSync(path.join(base, old, 'pid'), { encoding: 'utf8', flag: 'a+' }) || 0);
  if (!pid || !alive(pid)) fs.rmSync(path.join(base, old), { recursive: true, force: true });
}
const scratch = fs.mkdtempSync(path.join(base, 'run-'));
fs.writeFileSync(path.join(scratch, 'pid'), String(process.pid));
const work = path.join(scratch, 'work');
const remote = path.join(scratch, 'remote.git');
const gitconfig = path.join(scratch, 'gitconfig');
fs.writeFileSync(gitconfig, '[user]\n\tname = Admin E2E\n\temail = admin-e2e@test.invalid\n[commit]\n\tgpgsign = false\n[init]\n\tdefaultBranch = main\n');
const env = { ...process.env, GIT_CONFIG_GLOBAL: gitconfig, GIT_CONFIG_NOSYSTEM: '1', GIT_TERMINAL_PROMPT: '0' };
const git = (cwd, ...args) => execFileSync('git', args, { cwd, env, encoding: 'utf8' }).trim();

let child = null;
const cleanup = () => {
  child?.kill('SIGTERM');
  fs.rmSync(scratch, { recursive: true, force: true });
  fs.rmSync(STATE_FILE, { force: true });
};
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => (cleanup(), process.exit(0)));
process.on('exit', cleanup);

// The working tree's files, as they are now.
const repoRoot = git(frontend, 'rev-parse', '--show-toplevel');
const files = git(repoRoot, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean);
for (const file of files) {
  const from = path.join(repoRoot, file);
  if (!fs.existsSync(from) || fs.lstatSync(from).isDirectory()) continue;
  fs.mkdirSync(path.dirname(path.join(work, file)), { recursive: true });
  fs.copyFileSync(from, path.join(work, file));
}
git(scratch, 'init', '-q', '--bare', '-b', 'main', remote);
git(scratch, 'init', '-q', '-b', 'main', work);
git(work, 'add', '-A');
git(work, 'commit', '-q', '-m', 'seed: the working tree for the admin e2e test');
git(work, 'remote', 'add', 'origin', remote);
git(work, 'push', '-q', '-u', 'origin', 'main');
// The one remote is the bare repository beside the copy.
if (git(work, 'remote', 'get-url', 'origin') !== remote) throw new Error('admin-e2e: unexpected remote');

const workFrontend = path.join(work, 'Frontend');
const nodeModules = fs.realpathSync(path.join(frontend, 'node_modules'));
fs.symlinkSync(nodeModules, path.join(workFrontend, 'node_modules'), 'dir');
// The site's own config, with its cache in the copy and node_modules (outside it) readable.
fs.writeFileSync(
  path.join(workFrontend, 'vite.admin-e2e.config.mjs'),
  `import { mergeConfig } from 'vite'
import base from './vite.config.ts'
export default (env) => mergeConfig(base(env), {
  cacheDir: ${JSON.stringify(path.join(scratch, 'vite-cache'))},
  server: { port: ${port}, strictPort: true, fs: { allow: [${JSON.stringify(work)}, ${JSON.stringify(nodeModules)}] } },
})
`
);
fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
fs.writeFileSync(STATE_FILE, JSON.stringify({ scratch, work, frontend: workFrontend, remote, port }));

child = spawn(path.join(nodeModules, '.bin/vite'), ['--config', 'vite.admin-e2e.config.mjs'], { cwd: workFrontend, env, stdio: 'inherit' });
child.on('exit', (code) => {
  child = null;
  cleanup();
  process.exit(code ?? 0);
});
