import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';
import { isContentName } from '../src/content/validate.ts';
import { resolveConfig } from './config.ts';
import { AdminError } from './errors.ts';
import { rejectReason } from './guard.ts';
import { createAdmin, type Admin } from './publish.ts';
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

const readJson = (req: Req): Promise<Record<string, unknown>> =>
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
      if (size > MAX_BODY_BYTES) {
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

export const createHandler = (getAdmin: () => Promise<Admin>) => async (req: Req, res: Res) => {
  const reason = rejectReason(req);
  if (reason) {
    sendJson(res, 403, { error: `Forbidden: ${reason}` });
    return;
  }
  try {
    const admin = await getAdmin();
    const url = new URL(req.url ?? '/', 'http://localhost');
    const parts = url.pathname.split('/').filter(Boolean);
    const route = `${req.method} /${parts.map((p, i) => i === 1 && parts[0] === 'content' ? ':x' : p).join('/')}`;

    switch (route) {
      case 'GET /content/:x':
        return sendJson(res, 200, await admin.read(contentName(parts[1])));
      case 'POST /content/:x/preview':
        return sendJson(res, 200, await admin.preview(contentName(parts[1]), (await readJson(req)) as never));
      case 'POST /content/:x/publish':
        return sendJson(res, 200, await admin.publish(contentName(parts[1]), (await readJson(req)) as never));
      case 'POST /upload-image':
        return sendJson(res, 200, await saveUpload(admin.config.publicDir, await readJson(req)));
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
      sendJson(res, err.status, { error: err.message, step: err.step, details: err.details });
    } else {
      sendJson(res, 500, { error: err instanceof Error ? err.message : String(err) });
    }
  }
};

export const adminPlugin = (): Plugin => ({
  name: 'portfolio-local-admin',
  apply: 'serve',
  configureServer(server) {
    // ADMIN_REPO_ROOT points the admin at another checkout (e.g. a scratch clone for testing).
    const frontendDir = process.env.ADMIN_REPO_ROOT ? path.join(process.env.ADMIN_REPO_ROOT, 'Frontend') : server.config.root;
    let admin: Promise<Admin> | null = null;
    const getAdmin = () => (admin ??= resolveConfig({ frontendDir }).then((cfg) => createAdmin(cfg)));
    server.middlewares.use(ADMIN_API_PREFIX, createHandler(getAdmin));
    server.httpServer?.on('close', () => {
      admin?.then((a) => a.stop()).catch(() => undefined);
    });
  },
});
