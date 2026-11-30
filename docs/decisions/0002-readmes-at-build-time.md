# 0002 - Project READMEs are rendered at build time and cached in git

**Status:** accepted

**Context.** A project page should be able to show its GitHub README. Options: fetch and render it in the
browser; fetch it during the Vercel build; or render it ahead of time and commit the result.

**Decision.** `npm run readmes` (and a weekly GitHub Action) fetch each README, render it to sanitised HTML
and commit it as `src/generated/readmes/<slug>.json`. The deployed build only reads those files.

**Why.**
- *Browser*: needs a markdown parser, a sanitiser and a highlighter in the bundle (tens of kB), loosens the
  CSP (`connect-src`), is limited to 60 GitHub requests an hour per visitor address, and shows nothing when
  GitHub is down.
- *During the Vercel build*: makes deployments depend on GitHub's availability, and the deployed output would
  no longer equal what is in git. A failed fetch would have to fall back to a copy stored somewhere that is
  not guaranteed to exist.
- *Committed cache*: zero client JavaScript, no CSP change, the output is reviewable in git, an outage keeps
  serving the last copy, and a refresh costs one ETag-cached request per project.

**Trade-offs.** A README can be up to a week behind (or instant with `gh workflow run readmes.yml`). The
refresh commits to `main`, which makes the local checkout fall behind until it is pulled, and a push made with
`GITHUB_TOKEN` does not start CI, so the workflow runs its own checks.

**Safety.** The README is untrusted HTML, so it is parsed, rewritten, sanitised with GitHub's allowlist
(tightened, ids prefixed) and only then highlighted, at build time; see [../security.md](../security.md).
`unified` was chosen over `marked` because it can rewrite URLs inside the raw HTML that READMEs contain.
