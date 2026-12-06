# Testing (v3)

What runs, where, and how to run it. The older [testing overview](../testing.md) still describes the
unit suites by area; this page adds what v3 brought: the end-to-end projects, the admin's throwaway
repository and the checks that guard a release.

## Commands

```bash
cd Frontend
npm run lint && npx tsc -b           # ESLint, and the type check of the site, scripts and admin server
npm test                             # Vitest: about 1,100 tests in 76 files (jsdom for the UI, node for scripts and the admin server)
npm run build                        # also: content validation and the content guard (before and after), the bundle budget, no admin code in dist/
npx playwright test                  # every end-to-end project (build first: desktop and mobile test the built site)
npx playwright test --project admin  # only the admin's
npm audit --audit-level=high
```

## End to end (Playwright, `e2e/`)

Three projects (`playwright.config.ts`):

| Project | Serves | Runs |
|---|---|---|
| `desktop` | the built site, the way Vercel serves it (`scripts/preview-prod.mjs`: redirects, rewrites, real 404s, the CSP), port 4317 | everything but `admin.spec.ts`, at 1440×900 unless a test sets its own size |
| `mobile` | the same server | the same specs on a Pixel 7 (touch, a phone's window); specs that set their own sizes skip themselves here |
| `admin` | the dev server on a **throwaway copy** of the repository, port 4318 | `admin.spec.ts` only |

What the specs cover:

- `a11y.spec.ts`: zero serious or critical axe violations (WCAG 2.2 AA) on every kind of page, in both
  themes, with the phone menu open and closed.
- `snap.spec.ts`, `touch.spec.ts`: the hero ↔ journey glides with a wheel, the keys and a real finger
  (CDP touch events), the toolkit's split view, the footer reveal. See [scroll.md](scroll.md).
- `chips.spec.ts`, `tap.spec.ts`: rows of chips swipe sideways on a phone; small controls take a 44 px tap.
- `menu.spec.ts`: the phone menu (overlay, blur, focus trap, nothing moves behind it).
- `cursor.spec.ts`: every enabled button and link shows the pointer.
- `casefile.spec.ts`, `loading.spec.ts`, `to-top.spec.ts`: the case file's sheet, what the home page loads
  and when, Back to the top.
- `admin.spec.ts`: see below.

Clicks on things inside the sticky top bar use the mouse at the element's position, not
`locator.click()`, which first scrolls the element "into view" and so moves the page.

## The admin's test

The admin commits and pushes for real, so its test never sees this checkout.
`scripts/admin-e2e-server.mjs` copies the working tree (tracked and untracked files, not ignored ones)
into the system's temp folder (`portfolio-admin-e2e/run-*`), commits it as one "seed" commit on a
branch `main`, makes a bare repository beside it its only remote, links `node_modules`, and starts
the dev server there. A fresh copy for every run; a copy left by a killed run is deleted when the next
starts. Its git identity is a test one; no credentials are involved (the admin has no login, and the
test checks that a request without the admin's header gets 403).

The test edits a field of every kind (text, paragraph, list, month, choice, number, switch), uploads a
photo with GPS EXIF and a PDF with an author, checks the files on disk carry no metadata, reorders and
removes photos, publishes, checks the commit reached the throwaway remote, and sees each change on the
page. It also checks that the content guard refuses a phone number.

## Admin server unit tests

`Frontend/admin-server/*.test.ts` run against real temporary git repositories (a bare origin and
clones). New in v3:

- `handler.test.ts`: every write route refuses a request without the admin header or from another
  origin, before anything runs; uploads and publishes are rate limited (429 with `Retry-After`);
  errors carry no paths or stack traces.
- `content-check.test.ts`, `publish.test.ts`: the content guard on every save (and on the commit
  message), naming the field, never the term or the number; `site.json` can be changed but not added to
  or removed from; a photo taken out of the home page is deleted in the same commit, and put back if
  the push fails.
- `photos.test.ts`, `upload.test.ts`: a JPEG with GPS, camera and author EXIF comes out as WebP at the
  site's sizes with no metadata at all, for every kind; limits (size, pixels, too small, not an image).
- `resume.test.ts`: a PDF with an author, creator, producer, XMP and private data comes out with none
  of them; a résumé with a phone number in its text is refused.

## Flakiness

Run the whole suite twice before a release. Timing-sensitive specs (glides, momentum, the reveal)
wait for the motion to end rather than for a fixed time where they can; a failure that does not repeat
is still reported, not retried away (`retries` is 0 locally, 1 on CI).
