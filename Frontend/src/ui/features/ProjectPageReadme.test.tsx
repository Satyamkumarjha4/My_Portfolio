import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('the README on a project page', () => {
  it.each(['car-price-predictor', 'movie-buddy'])('%s shows its README (open: it has no written sections) once the cache has loaded', async (slug) => {
    renderAt(`/projects/${slug}`)
    const region = await screen.findByRole('region', { name: 'From the repository' })
    expect(region).toHaveAttribute('id', 'readme')
    const details = region.querySelector('details') as HTMLDetailsElement
    expect(details.open).toBe(true)
    expect(region.querySelector('.readme')?.children.length).toBeGreaterThan(3)
    expect(within(region).getByRole('link', { name: /View on GitHub/ })).toHaveAttribute('href', expect.stringContaining('github.com/Satyamkumarjha4/'))
  })

  it('is listed in "On this page" next to Overview, and only the project\'s own h2s are h2 (README headings are h3 and below)', async () => {
    renderAt('/projects/movie-buddy')
    const region = await screen.findByRole('region', { name: 'From the repository' })
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    expect(within(toc).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])).toEqual([
      ['Overview', '#overview'],
      ['From the repository', '#readme'],
    ])
    expect(region.querySelector('.readme h1, .readme h2')).toBeNull()
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Overview', 'From the repository', 'On this page', 'Get in Touch'])
  })

  it('README anchors stay inside the README: no element of the page outside it shares an id with it', async () => {
    renderAt('/projects/movie-buddy')
    const region = await screen.findByRole('region', { name: 'From the repository' })
    const inside = [...region.querySelectorAll('.readme [id]')].map((e) => e.id)
    expect(inside.length).toBeGreaterThan(5)
    for (const id of inside) expect(id.startsWith('readme-'), id).toBe(true)
    const outside = [...document.querySelectorAll('[id]')].filter((e) => !region.querySelector('.readme')!.contains(e)).map((e) => e.id)
    for (const id of inside) expect(outside).not.toContain(id)
    expect(new Set([...inside, ...outside]).size).toBe(inside.length + outside.length)
  })

  it.each(['binge-plus', 'contact-manager', 'tic-tac-toe-ai'])('%s has readme: false, so there is no README section and no heading', async (slug) => {
    renderAt(`/projects/${slug}`)
    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(screen.queryByRole('region', { name: 'From the repository' })).not.toBeInTheDocument())
    expect(screen.queryByText('From the repository')).not.toBeInTheDocument()
    expect(document.querySelector('.readme, #readme')).toBeNull()
    expect(screen.queryByRole('navigation', { name: 'On this page' })).not.toBeInTheDocument()
  })

  it('shows the page without the README first, so reading the top of it never waits for the README', () => {
    renderAt('/projects/movie-buddy')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Movie Buddy')
    expect(screen.getByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument()
  })
})
