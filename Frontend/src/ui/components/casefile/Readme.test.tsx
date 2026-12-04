import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Readme from './Readme'
import type { ProjectFile } from '../../../content/files'
import type { ReadmeCache } from '../../../content/readme/cache'

const doc = (o: Partial<ProjectFile> = {}) => ({ repoLabel: 'README.md · X', readme: true, repoUrl: 'https://github.com/o/x', ...o }) as ProjectFile
const ok: ReadmeCache = {
  slug: 'x',
  status: 'ok',
  source: { owner: 'o', repo: 'x', htmlUrl: 'https://github.com/o/x/blob/main/README.md' },
  html: '<p>Hello from the README.</p>',
  textLength: 500,
}

describe('the README sheet', () => {
  it('shows the sanitised HTML from the build-time cache, linking to the file on GitHub', () => {
    render(<Readme doc={doc()} cache={ok} />)
    expect(screen.getByText('Hello from the README.').closest('.readme')).not.toBeNull()
    expect(screen.getByRole('link', { name: /README\.md · X/ })).toHaveAttribute('href', 'https://github.com/o/x/blob/main/README.md')
  })

  it('says it is loading while the cache arrives', () => {
    render(<Readme doc={doc()} cache={undefined} />)
    expect(screen.getByRole('status')).toHaveTextContent('Loading the README…')
  })

  it.each([
    ['no cache', null],
    ['a README too short to show', { ...ok, textLength: 10 }],
    ['a skipped README', { ...ok, status: 'skipped', html: null } as ReadmeCache],
  ])("says the README isn't published yet for %s, linking the repository", (_, cache) => {
    render(<Readme doc={doc()} cache={cache} />)
    expect(screen.getByText('The README isn’t published yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /README\.md · X/ })).toHaveAttribute('href', 'https://github.com/o/x')
  })

  it('shows no link when there is no public repository, and ignores a cache for a README switched off', () => {
    render(<Readme doc={doc({ readme: false, repoUrl: undefined })} cache={ok} />)
    expect(screen.getByText('The README isn’t published yet.')).toBeInTheDocument()
    expect(screen.queryByText('Hello from the README.')).not.toBeInTheDocument()
  })

  it('says a README too large to show is on GitHub', () => {
    render(<Readme doc={doc()} cache={{ ...ok, status: 'too-large', html: null }} />)
    expect(screen.getByText(/too large to show here/)).toBeInTheDocument()
  })
})
