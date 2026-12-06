import type { ContentName } from '../content/schema';

// Marker that ends up in any bundle containing admin code; scripts/check-no-admin.mjs fails
// the production build if it (or the dev API prefix) is found in dist/.
export const ADMIN_SENTINEL = 'ADMIN_ONLY_SENTINEL_7f3c9e1b';

// The dev-server middleware (admin-server/plugin.ts). Every request carries X-Admin-Request,
// which the server requires so that other web pages cannot call this API from the browser.
const BASE = '/__admin/api';

export class AdminApiError extends Error {
  readonly status: number;
  readonly step?: string;
  readonly details?: Record<string, unknown>;
  // Same shape the old axios-style client exposed, so getErrorMessage keeps working.
  readonly response: { status: number; data: unknown };

  constructor(message: string, status: number, data: unknown, step?: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.step = step;
    this.details = details;
    this.response = { status, data };
  }
}

const request = async <T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> => {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        'X-Admin-Request': '1',
        'X-Admin-Client': ADMIN_SENTINEL,
        'Cache-Control': 'no-cache',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    throw new AdminApiError(
      `Cannot reach the dev server (${err instanceof Error ? err.message : 'network error'}). Is "npm run dev" running?`,
      0,
      undefined
    );
  }
  const text = await res.text();
  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = text;
  }
  if (!res.ok) {
    const d = (data ?? {}) as { error?: string; step?: string; details?: Record<string, unknown> };
    throw new AdminApiError(d.error || `Request failed with status ${res.status}`, res.status, data, d.step, d.details);
  }
  return data as T;
};

export const adminApi = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
};

// ---- Response shapes (mirror admin-server/*) ----

export type Action = 'create' | 'update' | 'delete';

export interface FieldChange {
  field: string;
  before: unknown;
  after: unknown;
}

export interface PublishInput {
  name: ContentName;
  action: Action;
  item?: Record<string, unknown>;
  id?: string;
}

export interface PreviewResponse {
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  changes: FieldChange[];
  defaultMessage: string;
  errors: string[];
  baseHash: string;
}

export interface PublishResponse {
  sha: string;
  commitUrl: string | null;
  paths: string[];
  pushWarning?: string;
}

export type DeployState = 'pushed' | 'building' | 'ready' | 'failed' | 'unknown';

export interface DeployInfo {
  state: DeployState;
  url: string | null;
  updatedAt: string;
}

export interface LastPublish {
  kind: 'publish' | 'undo';
  ok: boolean;
  at: string;
  message: string;
  name?: ContentName;
  action?: Action;
  sha?: string;
  commitUrl?: string | null;
  step?: string;
  error?: string;
  deploy?: DeployInfo | null;
}

export interface StatusResponse {
  branch: string;
  expectedBranch: string;
  ahead: number | null;
  behind: number | null;
  fetchError: string | null;
  dirtyContent: string[];
  busy: boolean;
  lastPublish: LastPublish | null;
  ghAvailable: boolean;
}

export interface UploadResponse {
  path: string;
  bytes: number;
}

// Folders under public/ that the dev server accepts uploads for (admin-server/upload.ts).
export type UploadDir = 'project_images' | 'achievement_images';
export const MAX_UPLOAD_BYTES = 1024 * 1024;

// Uploads an image into public/<dir>/ and returns its public path. When the name is taken,
// asks whether to replace the file or save it under a free name.
export const uploadImage = async (file: File, dir: UploadDir): Promise<string> => {
  if (file.size > MAX_UPLOAD_BYTES) throw new Error('Image is larger than 1 MB');
  const dataBase64 = await readFileAsBase64(file);
  try {
    return (await adminApi.post<UploadResponse>('/upload-image', { filename: file.name, dataBase64, dir })).path;
  } catch (err) {
    const suggestion = err instanceof AdminApiError && err.status === 409 ? String(err.details?.suggestion ?? '') : '';
    if (!suggestion) throw err;
    const overwrite = window.confirm(`${err instanceof Error ? err.message : 'File exists'}.\n\nOK = replace the existing file\nCancel = save as "${suggestion}" instead`);
    return (await adminApi.post<UploadResponse>('/upload-image', { filename: overwrite ? file.name : suggestion, dataBase64, overwrite, dir })).path;
  }
};

export interface RefreshReadmesResponse {
  started: boolean;
  command: string;
  reason?: string;
  runUrl?: string | null;
  workflowUrl?: string | null;
}

export const isTerminal = (state: DeployState | undefined) => state === 'ready' || state === 'failed' || state === 'unknown';

export const readFileAsBase64 = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the file'));
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
    reader.readAsDataURL(file);
  });

// ---- The v3 editor's uploads (admin-server/photos.ts, admin-server/resume.ts) ----

export type PhotoKind = 'hero' | 'terminus' | 'case' | 'achievement';
export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
export const MAX_RESUME_BYTES = 3 * 1024 * 1024;

export interface PhotoUpload {
  src: string;
  small?: string;
  width: number;
  height: number;
  bytes: number;
  edge?: string;
}

// Sends a photo to be made into the site's WebP sizes, without its metadata. `folder` is the
// project's slug, for a case file's picture.
export const uploadPhoto = async (file: File, kind: PhotoKind, folder?: string): Promise<PhotoUpload> => {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP image');
  if (file.size > MAX_PHOTO_BYTES) throw new Error('The photo is larger than 15 MB');
  return adminApi.post<PhotoUpload>('/upload-photo', { kind, folder, dataBase64: await readFileAsBase64(file) });
};

// Sends the résumé PDF; it is saved, without its metadata, at /resume.pdf.
export const uploadResume = async (file: File): Promise<{ path: string; bytes: number; pages: number }> => {
  if (file.type && file.type !== 'application/pdf') throw new Error('Choose a PDF');
  if (file.size > MAX_RESUME_BYTES) throw new Error('The PDF is larger than 3 MB');
  return adminApi.post('/upload-resume', { dataBase64: await readFileAsBase64(file) });
};
