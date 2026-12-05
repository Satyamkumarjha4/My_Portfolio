import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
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

  it('fills the card with the terminus photo, as decoration, under a slight dark overlay', () => {
    const { src, small } = site.terminus.photo
    const { container } = renderTerminus([src, small])
    const img = container.querySelector('img')
    expect(img).toHaveAttribute('src', small)
    expect(img).toHaveAttribute('srcset', `${small} 1200w, ${src} 2400w`)
    expect(img).toHaveAttribute('alt', '')
    expect(img?.nextElementSibling?.className).toContain('bg-black/25')
    expect(container.querySelector('svg[viewBox="0 60 1152 300"]')).toBeNull()
  })

  it('ships the photo (a placeholder until the real one is converted)', () => {
    for (const path of [site.terminus.photo.src, site.terminus.photo.small]) expect(existsSync(resolve(__dirname, '../../../../public', path.slice(1))), path).toBe(true)
  })

  it('has a short headline that fits two lines', () => {
    expect(site.terminus.headline).toBe('Next stop: your team?')
  })

  it('has three large contact tiles, each with its icon: email (with Copy), LinkedIn and GitHub', () => {
    renderTerminus()
    const tiles = within(screen.getByRole('list', { name: 'Contact' })).getAllByRole('listitem')
    expect(tiles).toHaveLength(3)
    expect(tiles[0]).toHaveTextContent(`Email${site.email}Copy email`)
    expect(within(tiles[1]).getByRole('link')).toHaveTextContent(`LinkedIn${site.linkedin.handle}`)
    expect(within(tiles[2]).getByRole('link')).toHaveTextContent(`GitHub${site.github.handle}`)
    for (const tile of tiles) {
      expect(tile.querySelector('svg')).not.toBeNull()
      // 64px tall at least (min-h-16).
      expect((tile.className.includes('min-h-16') ? tile : tile.querySelector('a'))?.className).toContain('min-h-16')
    }
  })

  it('copies the email address, says "Copied" and announces it', async () => {
    const writeText = vi.fn(() => Promise.resolve())
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    renderTerminus()
    await userEvent.click(screen.getByRole('button', { name: 'Copy email' }))
    expect(writeText).toHaveBeenCalledWith(site.email)
    expect(screen.getByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Email address copied.')
  })

  it('says so when the clipboard is out of reach', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('denied')) }, configurable: true })
    renderTerminus()
    await userEvent.click(screen.getByRole('button', { name: 'Copy email' }))
    expect(screen.getByRole('status')).toHaveTextContent('Could not copy')
  })

  it('opens external links in a new tab and says so', () => {
    renderTerminus()
    for (const link of screen.getAllByRole('link').filter((a) => a.getAttribute('target') === '_blank')) {
      expect(link).toHaveAttribute('rel', 'noreferrer')
      expect(link).toHaveTextContent('(opens in a new tab)')
    }
  })
})
