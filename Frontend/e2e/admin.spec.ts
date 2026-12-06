import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { expect, test, type Page } from '@playwright/test'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import sharp from 'sharp'

// The admin, end to end, in the "admin" project: the dev server on a throwaway copy of the repository
// with a throwaway remote (scripts/admin-e2e-server.mjs), so a publish commits and pushes there and
// nowhere else. The admin has no login (it answers this machine only), so there are no credentials:
// the test checks that a request without the admin's header is refused instead.
//
// It edits a field of every kind (a line of text, a paragraph, a list, a month, a photo with its alt
// text, the order of a list, a deletion, the résumé PDF, a choice from a list, a number, a switch),
// publishes, and sees each change on the page.

test.skip(({ baseURL }) => !baseURL?.includes(':4318'), 'the admin project only')
test.describe.configure({ mode: 'serial' })

const state = () => JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../node_modules/.cache/admin-e2e.json'), 'utf8')) as { frontend: string; remote: string; work: string }
const stamp = Date.now().toString(36)

const publish = async (page: Page) => {
  await page.getByRole('button', { name: 'Publish…' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Commit & push' }).click()
  await expect(dialog.getByRole('button', { name: 'Done' })).toBeVisible({ timeout: 30_000 })
  await dialog.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Published.', { exact: false })).toBeVisible()
}

// A photo as a phone takes it: GPS position, camera and author in its EXIF.
const phonePhoto = () =>
  sharp({ create: { width: 1400, height: 1600, channels: 3, background: '#2d5d8a' } })
    .withExif({ IFD0: { Make: 'TestCam', Artist: 'Someone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '28/1 36/1 0/1', GPSLongitudeRef: 'E', GPSLongitude: '77/1 12/1 0/1' } })
    .jpeg()
    .toBuffer()

const resumePdf = async (text: string) => {
  const pdf = await PDFDocument.create({ updateMetadata: false })
  pdf.addPage([400, 300]).drawText(text, { x: 20, y: 250, size: 10, font: await pdf.embedFont(StandardFonts.Helvetica) })
  pdf.setAuthor('Test Author')
  pdf.setProducer('Test Producer')
  return Buffer.from(await pdf.save({ useObjectStreams: false }))
}

test('a request without the admin’s header is refused, on the server', async ({ request }) => {
  const res = await request.post('/__admin/api/content/site/publish', { data: {} })
  expect(res.status()).toBe(403)
  expect((await request.post('/__admin/api/upload-photo', { data: {} })).status()).toBe(403)
})

test('the home page: text, a paragraph, a list, a month, a photo with alt text, its order, a deletion and the résumé PDF', async ({ page }) => {
  test.setTimeout(90_000)
  const { frontend, remote } = state()
  await page.goto('/admin/edit/site')
  await expect(page.getByRole('heading', { name: 'Home page' })).toBeVisible()

  const status = `Now · e2e ${stamp}`
  await page.getByLabel('Status line (over the name)').fill(status)
  await page.getByLabel('Intro line').fill(`A new line for the end of the page, ${stamp}.`)
  await page.getByRole('button', { name: /Add to .what i work on. point/i }).click()
  const points = page.getByRole('group', { name: /What I work on” points/ }).getByRole('textbox')
  await points.last().fill(`Testing the admin ${stamp}`)
  await page.getByLabel(/^Content true as of/).fill('2026-11')

  // A new hero photo: uploaded, then it needs its alt text before anything can be published.
  await page.getByRole('button', { name: 'Add to hero photo' }).click()
  await page.getByLabel('Upload photo', { exact: true }).setInputFiles({ name: 'phone.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto() })
  const src = page.locator('#field-photos-6-src')
  await expect(src).toHaveValue(/^\/photos\/hero-[0-9a-f]{10}\.webp$/, { timeout: 20_000 })
  const newPhoto = await src.inputValue()
  await expect(page.getByText(/1 problem to fix/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Publish…' })).toBeDisabled()
  await expect(page.locator('#field-photos-6-alt-problems')).toHaveText('Required')
  await page.locator('#field-photos-6-alt').fill(`A test photo ${stamp}`)
  await expect(page.getByRole('button', { name: 'Publish…' })).toBeEnabled()

  // To the top of the stack, and the last of the old ones taken out.
  for (let i = 7; i > 1; i--) await page.getByRole('button', { name: `Move Hero photo ${i} up` }).click()
  await expect(page.locator('#field-photos-0-src')).toHaveValue(newPhoto)
  const dropped = await page.locator('#field-photos-6-src').inputValue()
  await page.getByRole('button', { name: 'Remove Hero photo 7' }).click()

  // The résumé as a PDF: saved without its metadata at /resume.pdf.
  await page.getByLabel('Upload résumé PDF').setInputFiles({ name: 'cv.pdf', mimeType: 'application/pdf', buffer: await resumePdf('Software developer.') })
  await expect(page.getByLabel(/^Résumé \(a link/)).toHaveValue('/resume.pdf', { timeout: 20_000 })

  await publish(page)

  // The files: the photo in two sizes with no metadata, the dropped one gone, the PDF without its author.
  const photosDir = path.join(frontend, 'public/photos')
  for (const f of [newPhoto, newPhoto.replace('.webp', '-600.webp')]) {
    const meta = await sharp(path.join(frontend, 'public', f)).metadata()
    expect([meta.format, meta.exif, meta.xmp, meta.iptc, meta.icc]).toEqual(['webp', undefined, undefined, undefined, undefined])
  }
  expect(fs.existsSync(path.join(photosDir, path.basename(dropped)))).toBe(false)
  const pdf = fs.readFileSync(path.join(frontend, 'public/resume.pdf')).toString('latin1')
  expect(pdf).not.toMatch(/Test Author|Test Producer|FEFF0054006500730074/i)
  // Committed and pushed to the throwaway remote.
  expect(execFileSync('git', ['--git-dir', remote, 'log', '-1', '--format=%s', 'main'], { encoding: 'utf8' })).toMatch(/site/)

  // On the page.
  await page.goto('/')
  await expect(page.getByText(status, { exact: true }).first()).toBeVisible()
  await expect(page.locator('#top img').first()).toHaveAttribute('src', newPhoto)
  await expect(page.locator(`#top img[src="${dropped}"]`)).toHaveCount(0)
  const terminus = page.locator('#terminus')
  await expect(terminus.getByText(`Testing the admin ${stamp}`)).toBeAttached()
  await expect(terminus.getByText(`A new line for the end of the page, ${stamp}.`)).toBeAttached()
  await expect(terminus.getByRole('link', { name: /Download résumé/ })).toHaveAttribute('href', '/resume.pdf')
  await page.goto('/file/now')
  await expect(page.getByText('Nov 2026').first()).toBeAttached()
})

test('the content guard refuses a phone number, naming the field', async ({ page }) => {
  await page.goto('/admin/edit/site')
  await page.getByLabel('Intro', { exact: true }).fill('Call me on +91 98765 43210.')
  await page.getByRole('button', { name: 'Publish…' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(/bio: looks like a phone number/)).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Commit & push' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('the toolkit: a choice from a list and a number', async ({ page }) => {
  await page.goto('/admin/edit/techStacks')
  await page.getByRole('navigation', { name: 'Records' }).getByRole('button', { name: 'Python', exact: true }).click()
  await page.getByLabel('Category').selectOption('Backend')
  // Third in its new group: after Django (1) and FastAPI (2), before Flask (3; Python comes first in the file).
  await page.getByLabel('Order in its group').fill('3')
  await publish(page)
  await page.goto('/')
  await expect(page.locator('[data-group="Languages"] [data-skill="Python"]')).toHaveCount(0)
  await expect(page.locator('[data-group="Backend"] [data-skill]').nth(2)).toHaveAttribute('data-skill', 'Python')
})

test('the journey: a switch (an achievement made a highlight)', async ({ page }) => {
  const title = 'Web Development Training'
  await page.goto('/')
  await expect(page.locator('#journey').getByText(title)).toHaveCount(0)
  await page.goto('/admin/edit/achievements')
  await page.getByRole('navigation', { name: 'Records' }).getByRole('button', { name: title }).click()
  await page.getByLabel('Highlight', { exact: true }).check()
  await publish(page)
  await page.goto('/')
  await expect(page.locator('#journey').getByText(title).first()).toBeAttached()
})
