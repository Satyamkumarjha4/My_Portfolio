// The site's Content-Security-Policy (vercel.json) allows scripts from its own origin only, plus
// inline scripts listed by their SHA-256 hash. The one inline script is the theme script in
// index.html. postbuild checks every built page with missingScriptHashes, so changing that script
// without updating the hash fails the build instead of silently breaking the theme in production.
import crypto from 'node:crypto';

// The inline scripts the browser would run: no src, and not a data block such as JSON-LD.
export const inlineScripts = (html) =>
  [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(([, attrs]) => !/\bsrc\s*=/.test(attrs) && !/\btype\s*=\s*"application\/(ld\+)?json"/.test(attrs))
    .map(([, , code]) => code);

// As a CSP source: 'sha256-…'
export const scriptHash = (code) => `'sha256-${crypto.createHash('sha256').update(code, 'utf8').digest('base64')}'`;

// The Content-Security-Policy value that vercel.json sends with every page.
export const cspOf = (vercelJson) => {
  for (const rule of vercelJson.headers ?? []) {
    const header = rule.headers.find((h) => h.key.toLowerCase() === 'content-security-policy');
    if (rule.source === '/(.*)' && header) return header.value;
  }
  throw new Error('vercel.json has no Content-Security-Policy for /(.*)');
};

const scriptSrc = (csp) => {
  const directive = csp.split(';').map((d) => d.trim().split(/\s+/)).find(([name]) => name === 'script-src');
  return directive ? directive.slice(1) : [];
};

// The hashes of the page's inline scripts that the policy does not allow.
export const missingScriptHashes = (html, csp) => {
  const allowed = new Set(scriptSrc(csp));
  return inlineScripts(html).map(scriptHash).filter((h) => !allowed.has(h));
};
