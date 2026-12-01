# 0001 - Content in git, published by a local-only admin

**Status:** accepted

**Context.** The site used to read its content from an Express/Prisma/PostgreSQL API, with a protected
admin panel on the public site and a JWT. For a portfolio with four small tables edited by one person,
that meant a server to host and keep awake (cold starts of tens of seconds), a database, secrets, an
authentication system, a public attack surface, and a loading state on every page.

**Decision.** The content is four JSON files in the repository, validated by schemas at build time. The
site is static. Editing happens in an admin that exists only in the local dev server and publishes by
making a git commit and pushing to `main`; the push redeploys the site.

**Why.**
- Nothing to host or secure besides static files. No credentials to rotate, no rate limits, no CORS.
- Every content change is a reviewable, revertible commit, with the history of what changed and when.
- The build validates content, so a bad edit cannot deploy, and pages render with no loading or error states.
- The admin cannot be attacked from the internet because it is not there: it is absent from the production
  build (a build step fails if any trace of it ships) and answers only loopback requests with a custom header.

**Trade-offs.**
- Editing needs the repository checked out and `npm run dev` running; there is no "edit from my phone".
- A change takes a build and deploy (about a minute) instead of being instant.
- `main` is pushed to directly, so the admin's guard rules (only from `main`, not behind or ahead, only
  the changed file and its images) are what keep it safe.

**Consequences.** The old API is gone from the repository: its last version is the git tag `v1-fullstack` (`git checkout v1-fullstack`). See [../security.md](../security.md) and
[../architecture.md](../architecture.md).
