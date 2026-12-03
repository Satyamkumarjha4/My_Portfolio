import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '../../App'

const renderAt = (entry: string | { pathname: string; state?: unknown }) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>,
  )

describe('the placeholder pages of the line', () => {
  it.each([
    ['/work/astro', 'Astroraaga AI'],
    ['/work/vcare/nutri', 'Nutrition from a plate photo'],
    ['/file/cbs8', 'hackCBS 8.0'],
    ['/file/pyds', 'Python for Data Science'],
    ['/file/now', 'Now'],
    ['/file/ion/', 'ION Group'],
  ])('%s says the file opens in the next update, with a way back', (path, title) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(title)
    expect(screen.getByText('This file opens in the next update.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to the line' })).toHaveAttribute('href', '/#line')
    expect(document.title).toBe(`${title} | Satyam Kumar Jha`)
  })

  it('goes back to the line with the filters it came from', () => {
    renderAt({ pathname: '/file/cbs8', state: { lineSearch: '?show=hackathons' } })
    expect(screen.getByRole('link', { name: 'Back to the line' })).toHaveAttribute('href', '/?show=hackathons#line')
  })

  it.each(['/work/nope', '/work/astro/nope', '/file/nope', '/file/astro'])('%s is not found', (path) => {
    renderAt(path)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('404')
  })
})
