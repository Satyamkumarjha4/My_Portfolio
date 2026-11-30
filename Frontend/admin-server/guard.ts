// Request guard for the dev-only admin API. Checking the socket address alone is not
// enough: a malicious web page open in the same browser also connects from 127.0.0.1.
// So we additionally require a loopback Host (blocks DNS rebinding), a same-origin Origin
// when present, and a custom header (a cross-site request cannot set it without a CORS
// preflight, which this API never approves).

export const ADMIN_HEADER = 'x-admin-request';

const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface GuardRequest {
  socket: { remoteAddress?: string | null };
  headers: Record<string, string | string[] | undefined>;
}

const header = (req: GuardRequest, name: string) => {
  const v = req.headers[name];
  return Array.isArray(v) ? v[0] : v;
};

const hostnameOf = (host: string) => (host.startsWith('[') ? host.slice(0, host.indexOf(']') + 1) : host.split(':')[0]).toLowerCase();

// Returns null when the request is allowed, otherwise the reason it was rejected.
export const rejectReason = (req: GuardRequest): string | null => {
  if (!LOOPBACK_ADDRESSES.has(req.socket.remoteAddress ?? '')) return 'not a loopback connection';
  const host = header(req, 'host');
  if (!host || !LOOPBACK_HOSTS.has(hostnameOf(host))) return 'Host is not localhost';
  const origin = header(req, 'origin');
  if (origin) {
    try {
      if (new URL(origin).host.toLowerCase() !== host.toLowerCase()) return 'cross-origin request';
    } catch {
      return 'invalid Origin';
    }
  }
  if (header(req, ADMIN_HEADER) !== '1') return `missing ${ADMIN_HEADER} header`;
  return null;
};
