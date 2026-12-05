import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import Terminus from './Terminus'
import { site } from '../../../config/site'

const renderTerminus = (photos: readonly string[] = []) =>
  render(
    <MemoryRouter>
      <Terminus photos={photos} />
    </MemoryRouter>,
  )

describe('the terminus', () => {
  it('is the page footer, named by its headline, with every word from site.ts', () => {
    renderTerminus()
    const footer = screen.getByRole('contentinfo')
    expect(footer).toHaveAttribute('id', 'terminus')
    const heading = within(footer).getByRole('heading', { level: 2, name: site.terminus.headline })
    expect(footer).toHaveAttribute('aria-labelledby', heading.id)
    for (const text of [site.terminus.label, site.terminus.line, site.terminus.workOnTitle, ...site.terminus.workOn, site.location]) {
      expect(within(footer).getByText(text)).toBeInTheDocument()
    }
  })

  it('offers email (mailto), the résumé, GitHub and LinkedIn, and no phone number', () => {
    renderTerminus()
    expect(screen.getByRole('link', { name: site.terminus.emailLabel })).toHaveAttribute('href', `mailto:${site.email}`)
    expect(screen.getByRole('link', { name: site.email })).toHaveAttribute('href', `mailto:${site.email}`)
    expect(screen.getByRole('link', { name: /Download résumé/ })).toHaveAttribute('href', site.resumeUrl)
    expect(screen.getByRole('link', { name: /^GitHub/ })).toHaveAttribute('href', site.github.url)
    expect(screen.getByRole('link', { name: /^LinkedIn/ })).toHaveAttribute('href', site.linkedin.url)
    expect(document.querySelector('a[href^="tel:"]')).toBeNull()
  })

  it('says when the content was last updated, and links to the source and back to the top', () => {
    renderTerminus()
    expect(screen.getByText(`${site.footer.credit} · ${site.footer.stack} · last updated Dec 2026`)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /^Source/ })).toHaveAttribute('href', site.github.repoUrl)
    expect(screen.getByRole('link', { name: 'Back to the top ↑' })).toHaveAttribute('href', '/')
  })

  it('draws the lines running into the terminus when there is no photo', () => {
    const { container } = renderTerminus()
    expect(container.querySelector('img')).toBeNull()
    const motif = container.querySelector('svg[viewBox="0 60 1152 300"]')
    expect(motif).toHaveAttribute('aria-hidden', 'true')
    expect(motif?.querySelectorAll('path')).toHaveLength(4)
  })

  it('uses the first photo that exists, as decoration', () => {
    const { container } = renderTerminus([site.photos[1]])
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', site.photos[1])
    expect(img).toHaveAttribute('alt', '')
    expect(container.querySelector('svg[viewBox="0 60 1152 300"]')).toBeNull()
  })

  it('opens external links in a new tab and says so', () => {
    renderTerminus()
    for (const link of screen.getAllByRole('link').filter((a) => a.getAttribute('target') === '_blank')) {
      expect(link).toHaveAttribute('rel', 'noreferrer')
      expect(link).toHaveTextContent('(opens in a new tab)')
    }
  })
})
