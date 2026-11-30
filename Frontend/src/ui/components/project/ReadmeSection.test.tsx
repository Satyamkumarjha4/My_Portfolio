import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReadmeSection } from './ReadmeSection'
import type { ReadmeCache } from '../../../content/readme/cache'

const cache: ReadmeCache = {
  slug: 'demo',
  status: 'ok',
  fetchedAt: '2026-11-12T08:30:00.000Z',
  textLength: 900,
  html: '<h3 id="readme-intro">Intro</h3><p>Some <strong>README</strong> text.</p><table><tbody><tr><td>a</td></tr></tbody></table><pre><code class="hljs language-js"><span class="hljs-keyword">const</span> x</code></pre>',
  source: { owner: 'octo', repo: 'demo', ref: 'main', path: 'README.md', htmlUrl: 'https://github.com/octo/demo/blob/main/README.md' },
}

describe('ReadmeSection', () => {
  it('is a region named "From the repository" with an h2 and a details whose summary names the file, repository and fetch date', () => {
    render(<ReadmeSection cache={cache} open={false} />)
    const region = screen.getByRole('region', { name: 'From the repository' })
    expect(region).toHaveAttribute('id', 'readme')
    expect(within(region).getByRole('heading', { level: 2 })).toHaveAttribute('id', 'from-the-repository')
    expect(screen.getByText('README.md · octo/demo · fetched 12 Nov 2026')).toBeInTheDocument()
  })

  it('shows the README HTML inside .readme, and links to it on GitHub in a new tab', () => {
    const { container } = render(<ReadmeSection cache={cache} open />)
    const body = container.querySelector('.readme') as HTMLElement
    expect(within(body).getByRole('heading', { level: 3, name: 'Intro' })).toBeInTheDocument()
    expect(body.querySelector('strong')?.textContent).toBe('README')
    expect(body.querySelector('.hljs-keyword')?.textContent).toBe('const')
    const link = screen.getByRole('link', { name: /View on GitHub/ })
    expect(link).toHaveAttribute('href', 'https://github.com/octo/demo/blob/main/README.md')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('is open or collapsed as told, and the reader can toggle it', async () => {
    const user = userEvent.setup()
    const { container, rerender } = render(<ReadmeSection cache={cache} open={false} />)
    const details = container.querySelector('details') as HTMLDetailsElement
    expect(details.open).toBe(false)
    await user.click(screen.getByText(/README.md · octo\/demo/))
    expect(details.open).toBe(true)
    rerender(<ReadmeSection cache={cache} open />)
    expect((container.querySelector('details') as HTMLDetailsElement).open).toBe(true)
  })

  it('leaves out the date when the cache has none or a bad one', () => {
    const { rerender } = render(<ReadmeSection cache={{ ...cache, fetchedAt: undefined }} open />)
    expect(screen.getByText('README.md · octo/demo')).toBeInTheDocument()
    rerender(<ReadmeSection cache={{ ...cache, fetchedAt: 'yesterday' }} open />)
    expect(screen.queryByText(/fetched/)).not.toBeInTheDocument()
  })

  it('uses the folder\'s README name in the summary', () => {
    render(<ReadmeSection cache={{ ...cache, source: { ...cache.source!, path: 'apps/web/readme.markdown' } }} open />)
    expect(screen.getByText(/^readme.markdown · octo\/demo/)).toBeInTheDocument()
  })

  it('says a too-large README is too large, and links to it', () => {
    const big: ReadmeCache = { ...cache, status: 'too-large', html: null, textLength: 0 }
    const { container } = render(<ReadmeSection cache={big} open />)
    expect(screen.getByText(/This README is too large to show here/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Read it on GitHub/ })).toHaveAttribute('href', cache.source!.htmlUrl)
    expect(container.querySelector('details, .readme')).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'From the repository' })).toBeInTheDocument()
  })

  it.each([
    ['too short', { ...cache, textLength: 40 }],
    ['not found', { ...cache, status: 'not-found' as const, html: undefined }],
    ['skipped', { ...cache, status: 'skipped' as const, reason: 'disabled', source: null, html: undefined }],
    ['no html', { ...cache, html: null }],
  ])('renders nothing at all when the README is %s (no empty heading)', (_name, c) => {
    const { container } = render(<ReadmeSection cache={c} open />)
    expect(container).toBeEmptyDOMElement()
  })
})
