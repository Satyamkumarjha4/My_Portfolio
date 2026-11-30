import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { PreviewResponse } from '../api'

const calls: { method: string; path: string; body?: unknown }[] = []
let handler: (method: string, path: string, body?: unknown) => unknown

vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()
  return {
    ...actual,
    adminApi: {
      get: async (path: string) => {
        calls.push({ method: 'GET', path })
        return handler('GET', path)
      },
      post: async (path: string, body?: unknown) => {
        calls.push({ method: 'POST', path, body })
        return handler('POST', path, body)
      },
    },
  }
})

import { AdminApiError } from '../api'
import PublishDialog from './PublishDialog'

const preview = (over: Partial<PreviewResponse> = {}): PreviewResponse => ({
  before: { id: 'p1' },
  after: { id: 'p1' },
  changes: [
    { field: 'title', before: 'Car Price Prediction', after: 'Car Price Predictor' },
    { field: 'sortOrder', before: 1, after: 3 },
    { field: 'techStack', before: ['Python'], after: ['Python', 'Flask'] },
  ],
  defaultMessage: "content(projects): update 'Car Price Predictor'",
  errors: [],
  baseHash: 'hash-1',
  ...over,
})

const input = { name: 'projects' as const, action: 'update' as const, item: { id: 'p1', title: 'Car Price Predictor' } }

beforeEach(() => {
  calls.length = 0
  handler = (_m, path) => {
    if (path.endsWith('/preview')) return preview()
    throw new Error(`unexpected ${path}`)
  }
})

describe('PublishDialog', () => {
  it('shows a field-level before/after diff and an editable default commit message', async () => {
    const user = userEvent.setup()
    render(<PublishDialog input={input} onDone={() => undefined} />)

    expect(await screen.findByTestId('before-title')).toHaveTextContent('Car Price Prediction')
    expect(screen.getByTestId('after-title')).toHaveTextContent('Car Price Predictor')
    expect(screen.getByTestId('before-sortOrder')).toHaveTextContent('1')
    expect(screen.getByTestId('after-sortOrder')).toHaveTextContent('3')
    expect(screen.getByTestId('after-techStack')).toHaveTextContent('Python, Flask')

    const message = screen.getByLabelText('Commit message')
    expect(message).toHaveValue("content(projects): update 'Car Price Predictor'")
    await user.clear(message)
    await user.type(message, 'content: retitle')

    handler = (_m, path) => {
      if (path.endsWith('/publish')) return { sha: 'a'.repeat(40), commitUrl: 'https://github.com/o/r/commit/aaaa', paths: [] }
      if (path === '/status') return { lastPublish: null, ghAvailable: false }
      throw new Error(`unexpected ${path}`)
    }
    await user.click(screen.getByRole('button', { name: 'Commit & push' }))

    await screen.findByText(/Committed and pushed/)
    const publish = calls.find((c) => c.path.endsWith('/publish'))
    expect(publish?.body).toMatchObject({ action: 'update', message: 'content: retitle', baseHash: 'hash-1', item: input.item })
    expect(screen.getByRole('link', { name: /View commit on GitHub/ })).toHaveAttribute('href', 'https://github.com/o/r/commit/aaaa')
  })

  it('disables Commit while validation errors exist and lists them', async () => {
    handler = () => preview({ errors: ['projects.json: [0].githubUrl: Must be an http(s) URL'] })
    render(<PublishDialog input={input} onDone={() => undefined} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('githubUrl')
    expect(screen.getByRole('button', { name: 'Commit & push' })).toBeDisabled()
  })

  it('disables Commit when nothing changed', async () => {
    handler = () => preview({ changes: [] })
    render(<PublishDialog input={input} onDone={() => undefined} />)
    expect(await screen.findByText('No changes to publish.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Commit & push' })).toBeDisabled()
  })

  it('names the failing step and the reason, and lets you retry', async () => {
    const user = userEvent.setup()
    render(<PublishDialog input={input} onDone={() => undefined} />)
    await screen.findByTestId('before-title')

    handler = () => {
      throw new AdminApiError('rejected by test hook\n(Your files were restored; nothing was published.)', 500, {}, 'push')
    }
    await user.click(screen.getByRole('button', { name: 'Commit & push' }))
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Failed at step: push')
    expect(alert).toHaveTextContent('rejected by test hook')
    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled()
  })

  it('offers a Pull button when behind, then re-previews the change', async () => {
    const user = userEvent.setup()
    render(<PublishDialog input={input} onDone={() => undefined} />)
    await screen.findByTestId('before-title')

    handler = () => {
      throw new AdminApiError('Local main is 2 commit(s) behind origin/main. Pull first.', 409, {}, 'behind')
    }
    await user.click(screen.getByRole('button', { name: 'Commit & push' }))
    const pull = await screen.findByRole('button', { name: 'Pull from origin' })

    handler = (_m, path) => (path === '/pull' ? { ahead: 0, behind: 0 } : preview({ baseHash: 'hash-2' }))
    await user.click(pull)
    await waitFor(() => expect(calls.filter((c) => c.path.endsWith('/preview'))).toHaveLength(2))
    expect(calls.some((c) => c.path === '/pull')).toBe(true)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Commit & push' })).toBeEnabled())
  })

  it('Escape cancels the dialog without reaching handlers underneath', async () => {
    const user = userEvent.setup()
    const onDone = vi.fn()
    const underneath = vi.fn()
    window.addEventListener('keydown', underneath)
    render(<PublishDialog input={input} onDone={onDone} />)
    await screen.findByTestId('before-title')
    await user.keyboard('{Escape}')
    expect(onDone).toHaveBeenCalledWith(false)
    expect(underneath).not.toHaveBeenCalled()
    window.removeEventListener('keydown', underneath)
  })

  it('reports a failed preview', async () => {
    handler = () => {
      throw new AdminApiError('No projects item with id "zzz"', 404, {}, 'validate')
    }
    render(<PublishDialog input={input} onDone={() => undefined} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('No projects item')
  })
})
