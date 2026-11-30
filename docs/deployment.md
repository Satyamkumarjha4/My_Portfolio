# Deployment

The site is a static build, deployed by Vercel on every push to `main`. There is nothing else to run.

## How it is set up

| Piece | Setting |
|---|---|
| Vercel project | Root directory `Frontend` (where `vercel.json` is), with the Vite preset's defaults: build `npm run build`, output `dist`. These are dashboard settings, not in the repository: check them in the Vercel project if a deployment misbehaves |
| Routing, redirects, headers | `Frontend/vercel.json` (committed). The CSP is there too |
| Environment variables | None required. `VITE_SITE_URL` (optional) sets the public URL used in canonical links, share tags, the sitemap and `robots.txt`; the default is in `Frontend/scripts/site-url.mjs` |
| Production branch | `main`. Every other branch and pull request gets a preview deployment |
| CI | `.github/workflows/ci.yml` on pushes to `main` and on pull requests: install, lint, test, build, `npm audit --omit=dev --audit-level=high` (Node 22) |
| README refresh | `.github/workflows/readmes.yml`, weekly and by hand (below) |
| Dependency updates | Dependabot (`.github/dependabot.yml`): npm weekly, GitHub Actions monthly; semver-major bumps are ignored on purpose and done by hand |

`main` has no branch protection. The local admin and the README workflow both push to it directly.

## What a deploy does

Vercel runs `npm run build`, which validates the content, type-checks, bundles, writes the per-route
HTML, `404.html`, `sitemap.xml` and `robots.txt`, checks the bundle budget and checks that no admin
code is in the output. If any of that fails, nothing is deployed and the previous deployment keeps
serving. The build makes **no network calls**: the READMEs it shows are read from files in the
repository.

## Publishing a content change

Edit through the local admin (it commits and pushes for you), or commit the JSON by hand. Either way:

1. The push to `main` starts a Vercel deployment.
2. The admin follows it by asking GitHub for the commit's status (needs `gh auth login`); you can also
   watch it in the Vercel dashboard or on the commit page on GitHub.
3. To undo: **Undo last publish** in the admin, or `git revert` the commit.

Pull requests get a preview deployment with the change; check the manual list in
[local-testing.md](local-testing.md) there for anything that touches routing, headers or the build.

## The weekly README refresh

`readmes.yml` runs every Monday (03:17 UTC) and on demand. It fetches the READMEs, validates the
content, runs the README tests and a full build, and, only if a cache file changed, commits
`chore(readmes): refresh cached READMEs` to `main` as `github-actions[bot]`. That push starts a Vercel
deployment like any other.

```bash
gh workflow run readmes.yml                    # run it now (or Actions > Refresh READMEs > Run workflow)
gh run list --workflow=readmes.yml --limit 3
gh run watch                                   # follow a run
```

- The repository's default workflow permission is read-only, which is fine: the workflow file declares
  `permissions: contents: write` itself, and that is all it asks for.
- A push made with the workflow's `GITHUB_TOKEN` does **not** start `ci.yml`, which is why the workflow
  runs the checks itself before it commits.
- After it commits, your local `main` is behind. The admin refuses to publish until you pull.
- To check that Vercel deployed the bot's commit:
  ```bash
  SHA=$(git ls-remote origin refs/heads/main | cut -f1)
  gh api repos/<owner>/<repo>/commits/$SHA/status --jq '.state, (.statuses[] | [.context, .state, .target_url] | @tsv)'
  gh api repos/<owner>/<repo>/commits/$SHA/check-runs --jq '.check_runs[] | [.name, .status, .conclusion] | @tsv'
  ```
  A `Vercel` entry with state `success` means it deployed. If Vercel ever does not deploy commits pushed by
  the bot, create a Deploy Hook in the Vercel project settings, store its URL as the repository secret
  `VERCEL_DEPLOY_HOOK`, and add a last step to the workflow that `curl -X POST`s it.

## Rolling back

- A bad content change: `git revert <sha>` (or the admin's undo) and push.
- A bad release: in Vercel, promote an earlier deployment, then revert on `main`.

## Custom domain

Add the domain in Vercel, set `VITE_SITE_URL` to it (Vercel project environment variables, for the
Production environment), redeploy, and update `DEFAULT_SITE_URL` in `Frontend/scripts/site-url.mjs` if you
want local builds to match. Canonical links, share tags and the sitemap all follow `VITE_SITE_URL`.
