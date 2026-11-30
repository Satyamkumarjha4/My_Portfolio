# Testing the site locally the way production serves it

`npm run dev` is not production: it has no CSP, no `vercel.json` routing and no per-route HTML.
Before relying on a change to routing, headers or the build, run the production build locally.

```bash
cd Frontend
PORT=4173 npm run preview:prod        # builds with VITE_SITE_URL=http://localhost:4173, then serves dist/
npm run preview:prod -- --skip-build  # serve the existing dist/ again
```

`scripts/preview-prod.mjs` serves `dist/` with `scripts/vercel-emulator.mjs`, a small stand-in for
Vercel that applies `vercel.json`: redirects first, then files, then rewrites, a real `404` with the
`404.html` page for everything else, and the same response headers (including the CSP). Use it to check
that a violation of the CSP shows up in the browser console, that `/projects/<slug>` is served, that old
URLs redirect, and that an unknown project is a 404 with the site's own not-found page.

What it cannot tell you (only a real Vercel deployment can): whether Vercel serves `404.html` with a 404
status for unknown project URLs, whether the `/projects/:slug` rewrite is needed or harmless, how
trailing-slash URLs behave, and whether Vercel deploys commits pushed by the README workflow. Check
those on the first preview deployment of a change that touches them.

## Manual checklist for a pull request preview

1. `/` loads; each header tab scrolls to its section and shows as current; `/#projects` and
   `/#contact` opened directly land on the section with the heading below the header.
2. Each project page loads with its own title (view source) and share image; a project with a README
   shows "From the repository"; one with `readme: false` shows none.
3. `/projects/unknown` returns 404 and shows the site's 404 page.
4. `/about`, `/projects`, `/info`, `/status`, `/contact` (with and without a trailing slash) redirect
   to the home page, with the right `#section` for the first three and `/contact`.
5. The browser console shows no errors and no CSP violations; `/sitemap.xml` lists `/` and one URL per project.
6. With reduced motion enabled in the OS, nothing slides or scrolls on its own.

## Testing the admin without risk

See "Trying the admin without touching your real repository" in [development.md](development.md).
