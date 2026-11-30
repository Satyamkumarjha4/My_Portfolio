# Security

## What there is to protect

A public, read-only portfolio with no accounts, no forms that send data, no backend, no database and no
secrets in the repository. The things worth protecting are the integrity of what visitors see, the
visitors' browsers (no script injection), and the owner's GitHub access, which the local admin uses.

## The site (what a visitor's browser gets)

| Area | Control |
|---|---|
| Content Security Policy | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` (`Frontend/vercel.json`). No inline scripts, no third-party scripts, **no network requests to anything but the site itself**, and nothing is framed. Inline styles are allowed because the UI sets some (framer-motion, React `style` props) |
| Other headers | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` denying camera, microphone and geolocation |
| No frames | Certificates open in a new tab (`rel="noopener noreferrer"`) instead of an embedded Drive preview, so `frame-src` is `'none'`. A test scans the source for `<iframe>`, `<frame>`, `<embed>` and `<object>` |
| Content is data | Text from the JSON files is rendered as text by React, or through `RichText`, which only makes paragraphs, headings and lists and never parses HTML. Links and images from content go through `safeUrl` (http, https and same-site paths only) |
| Content is validated | zod `strictObject` schemas with length limits; URLs must be http(s); image paths must exist; checked at build and before the admin writes |
| READMEs | See below |
| Structured data | The JSON-LD in each project page escapes `<` so text from the content can never end the `<script>` element |
| Dependencies | `npm audit --omit=dev --audit-level=high` in CI; Dependabot weekly (npm) and monthly (Actions) |

## READMEs (the one place third-party HTML enters)

A README is written by whoever controls the repository, and rendered as HTML on the site, so it is treated
as hostile input:

1. It is rendered **at build time**, never in the browser. No request from a visitor ever reaches GitHub, and
   no parser or sanitiser is shipped to the browser (the bundle check fails if one is).
2. The pipeline parses markdown and raw HTML, rewrites relative links and images (refusing any path that
   climbs out of the repository), then **sanitises with GitHub's own allowlist, tightened**: only
   http, https and mailto links, http and https images; no `script`, `style`, `iframe`, `object`, `embed`,
   `svg`, `math`, forms or form controls; no `style` attribute, no event handler, no `srcset`; every `id` and
   anchor name gets the prefix `readme-` so a README can never take over the page's own ids (a heading
   "Features" is `id="readme-features"`); external links get `target="_blank" rel="noopener noreferrer"`.
   Syntax highlighting runs after sanitising and only adds CSS classes.
3. The result is stored as a string in a committed JSON file, reviewable in git, and shown with
   `dangerouslySetInnerHTML` in exactly one component (a test keeps it that way).
4. A suite of about 90 hostile inputs (script in many spellings, `javascript:` and `data:` links with tabs,
   newlines and entities, iframes, svg, forms, mutation-XSS shapes, id and DOM clobbering) must produce no
   script, handler, style, frame or unsafe URL, only allowlisted attributes, and only prefixed ids.
5. A README that is too large (100 kB of markdown, 150 kB of HTML) is not shown; a README that is nested
   thousands of levels deep is refused instead of crashing the build.

## The local admin

The admin can change the site, so it is built to be unreachable from outside:

- **Absent from production.** It is a Vite dev-server plugin (`apply: 'serve'`) and its route exists only
  under `import.meta.env.DEV`. After every build `check-no-admin.mjs` scans `dist/` for the admin's
  marker string, its API prefix, its request header and any `Admin-*.js` chunk, and fails the build on a hit.
  Public code never imports admin code.
- **Local only.** The API accepts a request only from a loopback address with a localhost `Host` (blocks DNS
  rebinding), a same-origin `Origin` when present, and an `X-Admin-Request` header (a page on another site
  cannot add it without a CORS preflight, which the API never approves). There is no login because there
  is nothing to log in to remotely.
- **Narrow powers.** It can write one of four known content files, upload an image of a known type into one
  of two known folders (the folder is checked against an allowlist; the type is read from the bytes, not
  the name), and run `git` and `gh` with fixed argument lists through `execFile`, never a shell. User text
  (commit messages) is length-checked and passed as an argument.
- **Safe by default.** It publishes only from `main`, only when it is neither behind nor ahead of the
  remote, only when the file has no uncommitted edits, validates before writing, commits only the file and
  its own images, and rolls back if a step fails. One operation runs at a time.

## Remaining risks

- The admin acts with your git credentials. Anyone who can run code on your machine can use it; so can any
  local process that sets the required headers. Do not run the dev server on a shared machine or expose its
  port (the default `localhost` binding is what keeps it local).
- `main` has no branch protection, so a push by you, the admin or the README workflow goes straight to
  production. The README workflow's checks (validate, tests, build) are the only gate on its commits.
- Content (and README) text is trusted to the extent described above. A project's `demoUrl` and
  `githubUrl` are links the owner chose; the site does not check where they lead.
- `style-src 'unsafe-inline'` remains in the CSP (inline `style` attributes from the UI). Removing it needs
  the animation library and the components to stop setting inline styles.
