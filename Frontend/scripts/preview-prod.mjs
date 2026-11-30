// npm run preview:prod
// Production-like local run: build the site and serve dist/ the way Vercel would
// (redirects, rewrites, real 404s, vercel.json headers incl. the CSP).
//
//   PORT=4173 npm run preview:prod
//   npm run preview:prod -- --skip-build        # just serve the existing dist/
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createVercelServer } from './vercel-emulator.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const value = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};

const port = Number(value('port', process.env.PORT)) || 4173;
const siteUrl = `http://localhost:${port}`;
const distDir = path.join(root, 'dist');

if (!flag('skip-build')) {
  console.log(`\n[preview:prod] building with VITE_SITE_URL=${siteUrl}\n`);
  const result = spawnSync('npm', ['run', 'build'], {
    cwd: root,
    stdio: 'inherit',
    env: { ...process.env, VITE_SITE_URL: siteUrl },
  });
  if (result.status !== 0) {
    console.error('[preview:prod] build failed');
    process.exit(result.status ?? 1);
  }
}

if (!fs.existsSync(path.join(distDir, 'index.html'))) {
  console.error('[preview:prod] dist/ not found. Run without --skip-build first.');
  process.exit(1);
}

const vercelJson = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const { server } = createVercelServer({
  distDir,
  vercelJson,
  log: (method, urlPath, status, how) => {
    if (urlPath.startsWith('/assets/')) return;
    console.log(`${new Date().toLocaleTimeString('en-GB')}  ${method} ${urlPath} -> ${status} (${how})`);
  },
});

server.listen(port, () => {
  console.log(`\n[preview:prod] serving dist/ at ${siteUrl}  (Vercel emulation: redirects, rewrites, 404s, headers)`);
  if (!vercelJson.headers?.some((h) => h.headers.some((x) => x.key === 'Content-Security-Policy'))) {
    console.log('[preview:prod] no Content-Security-Policy header found in vercel.json');
  }
  console.log('[preview:prod] press Ctrl+C to stop\n');
});
