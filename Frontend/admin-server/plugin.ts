import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { isContentName } from '../src/content/validate.ts';
import { resolveConfig } from './config.ts';
import { AdminError } from './errors.ts';
import { rejectReason } from './guard.ts';
import { createAdmin, type Admin } from './publish.ts';
import { savePhoto } from './photos.ts';
import { saveResume } from './resume.ts';
import { saveUpload } from './upload.ts';

// Dev-only admin API. `apply: 'serve'` keeps it out of `vite build` entirely; the admin UI
// is likewise only routed under import.meta.env.DEV (see src/App.tsx).
const ADMIN_API_PREFIX = '/__admin/api';
const MAX_BODY_BYTES = 2 * 1024 * 1024;

type Req = IncomingMessage;
type Res = ServerResponse;

const sendJson = (res: Res, status: number, body: unknown) => {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
};

// Error messages go to the browser without the machine's paths (the repository's folder or the home
// folder) or stack traces. An error that is not one of ours says only that something went wrong; the
// whole error is written to the dev server's terminal.
export const scrub = (text: string, roots: string[]) =>
  [...roots]
    .filter((r) => r && r.length > 1)
    .sort((a, b) => b.length - a.length)
    // A root only as a whole folder ("/a/b" in "/a/b/c", not in "/a/bc").
    .reduce((out, root) => out.replace(new RegExp(`${root.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w.-])`, 'g'), root === os.homedir() ? '~' : '.'), text);

const scrubValue = (value: unknown, roots: string[]): unknown =>
  typeof value === 'string'
    ? scrub(value, roots)
    : Array.isArray(value)
      ? value.map((v) => scrubValue(v, roots))
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, scrubValue(v, roots)]))
        : value;

// At most `limit` requests of a kind per `windowMs`, for the whole admin (it serves one person on one
// machine): a runaway script or a stuck button cannot fill the disk or the git history.
export interface Limits {
  upload: number;
  write: number;
  windowMs: number;
}
export const DEFAULT_LIMITS: Limits = { upload: 30, write: 30, windowMs: 60_000 };

const rateLimiter = (limits: Limits, now: () => number) => {
  const seen: Record<string, number[]> = {};
  return (kind: 'upload' | 'write') => {
    const t = now();
    const recent = (seen[kind] ?? []).filter((at) => t - at < limits.windowMs);
    if (recent.length >= limits[kind]) {
      seen[kind] = recent;
      return Math.ceil((limits.windowMs - (t - recent[0])) / 1000);
    }
    seen[kind] = [...recent, t];
    return 0;
  };
};

const UPLOAD_ROUTES = new Set(['POST /upload-image', 'POST /upload-photo', 'POST /upload-resume']);
const WRITE_ROUTES = new Set(['POST /content/:x/publish', 'POST /undo-last', 'POST /pull', 'POST /refresh-readmes']);
// A photo can be large (a phone's original); the body is base64, a third bigger than the file.
const BODY_LIMITS: Record<string, number> = { 'POST /upload-photo': 22 * 1024 * 1024, 'POST /upload-resume': 6 * 1024 * 1024 };

const readJson = (req: Req, maxBytes = MAX_BODY_BYTES): Promise<Record<string, unknown>> =>
  new Promise((resolve, reject) => {
    const type = String(req.headers['content-type'] ?? '');
    if (!type.startsWith('application/json')) {
      reject(new AdminError('Content-Type must be application/json', { status: 415 }));
      return;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new AdminError('Request body too large', { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        const text = Buffer.concat(chunks).toString('utf8');
        const parsed = text ? JSON.parse(text) : {};
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
        resolve(parsed);
      } catch {
        reject(new AdminError('Body must be a JSON object', { status: 400 }));
      }
    });
    req.on('error', reject);
  });

const contentName = (raw: string) => {
  const name = decodeURIComponent(raw);
  if (!isContentName(name)) throw new AdminError(`Unknown content "${name}"`, { status: 404 });
  return name;
};

export interface HandlerOptions {
  limits?: Limits;
  now?: () => number;
  // Folders whose paths never reach the browser (the repository's, the home folder).
  roots?: string[];
  log?: (err: unknown) => void;
}

// Every request passes the guard (guard.ts) before anything else: this check is on the server, for
// every route that reads or writes, whatever the page does.
export const createHandler = (getAdmin: () => Promise<Admin>, opts: HandlerOptions = {}) => {
  const limit = rateLimiter(opts.limits ?? DEFAULT_LIMITS, opts.now ?? Date.now);
  const log = opts.log ?? ((err: unknown) => console.error('[admin]', err));
  return async (req: Req, res: Res) => {
    const reason = rejectReason(req);
    if (reason) {
      sendJson(res, 403, { error: `Forbidden: ${reason}` });
      return;
    }
    const roots = [...(opts.roots ?? []), os.tmpdir(), os.homedir()];
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      const parts = url.pathname.split('/').filter(Boolean);
      const route = `${req.method} /${parts.map((p, i) => i === 1 && parts[0] === 'content' ? ':x' : p).join('/')}`;
      const kind = UPLOAD_ROUTES.has(route) ? 'upload' : WRITE_ROUTES.has(route) ? 'write' : null;
      const wait = kind ? limit(kind) : 0;
      if (wait) {
        res.setHeader('Retry-After', String(wait));
        return sendJson(res, 429, { error: `Too many ${kind === 'upload' ? 'uploads' : 'changes'} in a minute. Try again in ${wait} s.`, step: 'rate-limit' });
      }
      const admin = await getAdmin();
      if (admin.config?.repoRoot) roots.push(admin.config.repoRoot);
      const body = () => readJson(req, BODY_LIMITS[route]);

      switch (route) {
        case 'GET /content/:x':
          return sendJson(res, 200, await admin.read(contentName(parts[1])));
        case 'POST /content/:x/preview':
          return sendJson(res, 200, await admin.preview(contentName(parts[1]), (await body()) as never));
        case 'POST /content/:x/publish':
          return sendJson(res, 200, await admin.publish(contentName(parts[1]), (await body()) as never));
        case 'POST /upload-image':
          return sendJson(res, 200, await saveUpload(admin.config.publicDir, await body()));
      case 'POST /upload-photo':
        return sendJson(res, 200, await savePhoto(admin.config.publicDir, await body()));
      case 'POST /upload-resume':
        return sendJson(res, 200, await saveResume(admin.config.publicDir, await body()));
        case 'GET /status':
          return sendJson(res, 200, await admin.status({ fetch: url.searchParams.get('fetch') === '1' }));
        case 'POST /refresh-readmes':
          return sendJson(res, 200, await admin.refreshReadmes());
        case 'POST /pull':
          return sendJson(res, 200, await admin.pull());
        case 'POST /undo-last':
          return sendJson(res, 200, await admin.undoLast());
        default:
          return sendJson(res, 404, { error: 'Not found' });
      }
    } catch (err) {
      if (err instanceof AdminError) {
        sendJson(res, err.status, scrubValue({ error: err.message, step: err.step, details: err.details }, roots));
      } else {
        log(err);
        sendJson(res, 500, { error: 'Something went wrong in the dev server. Its terminal has the details.' });
      }
    }
  };
};

export const adminPlugin = (): Plugin => ({
  name: 'portfolio-local-admin',
  apply: 'serve',
  configureServer(server) {
    // ADMIN_REPO_ROOT points the admin at another checkout (e.g. a scratch clone for testing).
    const frontendDir = process.env.ADMIN_REPO_ROOT ? path.join(process.env.ADMIN_REPO_ROOT, 'Frontend') : server.config.root;
    let admin: Promise<Admin> | null = null;
    const getAdmin = () => (admin ??= resolveConfig({ frontendDir }).then((cfg) => createAdmin(cfg)));
    server.middlewares.use(ADMIN_API_PREFIX, createHandler(getAdmin, { roots: [frontendDir, path.dirname(frontendDir)] }));
    server.httpServer?.on('close', () => {
      admin?.then((a) => a.stop()).catch(() => undefined);
    });
  },
});
