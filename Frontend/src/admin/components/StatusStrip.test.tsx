import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { StatusResponse } from '../api'

let status: StatusResponse
const posts: string[] = []
vi.mock('../api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api')>()
  return {
    ...actual,
    adminApi: {
      get: async () => status,
      post: async (path: string) => {
        posts.push(path)
        return {}
      },
    },
  }
})

import StatusStrip from './StatusStrip'

const base: StatusResponse = { branch: 'main', expectedBranch: 'main', ahead: 0, behind: 0, fetchError: null, dirtyContent: [], busy: false, lastPublish: null, ghAvailable: true }

beforeEach(() => {
  posts.length = 0
  status = base
})

describe('StatusStrip (state comes only from GET /status)', () => {
  it('rebuilds the last publish and its deploy state after a reload', async () => {
    status = {
      ...base,
      lastPublish: {
        kind: 'publish', ok: true, at: '2026-11-30T10:00:00Z', message: "content(projects): update 'Car'", sha: 'abcdef1234567890',
        commitUrl: 'https://github.com/o/r/commit/abcdef1', deploy: { state: 'building', url: 'https://vercel.com/d', updatedAt: '2026-11-30T10:00:05Z' },
      },
    }
    render(<StatusStrip />)
    expect(await screen.findByTestId('last-publish')).toHaveTextContent("content(projects): update 'Car'")
    expect(screen.getByTestId('last-publish')).toHaveTextContent('abcdef1')
    expect(screen.getByTestId('deploy-state')).toHaveTextContent('building')
    expect(screen.getByRole('link', { name: 'Vercel' })).toHaveAttribute('href', 'https://vercel.com/d')
  })

  it('shows the failing step of a failed publish', async () => {
    status = { ...base, lastPublish: { kind: 'publish', ok: false, at: 'x', message: 'm', step: 'push', error: 'rejected' } }
    render(<StatusStrip />)
    expect(await screen.findByTestId('last-publish')).toHaveTextContent('failed at push')
  })

  it('shows ahead/behind and a Pull button only when behind', async () => {
    status = { ...base, behind: 2 }
    const user = userEvent.setup()
    render(<StatusStrip />)
    expect(await screen.findByTestId('sync-state')).toHaveTextContent('0 ahead · 2 behind')
    await user.click(screen.getByRole('button', { name: 'Pull' }))
    expect(posts).toEqual(['/pull'])
  })

  it('has no Pull button when in sync', async () => {
    render(<StatusStrip />)
    expect(await screen.findByTestId('sync-state')).toHaveTextContent('in sync with origin')
    expect(screen.queryByRole('button', { name: 'Pull' })).not.toBeInTheDocument()
  })

  it('asks for confirmation before undoing', async () => {
    const user = userEvent.setup()
    render(<StatusStrip />)
    await user.click(await screen.findByRole('button', { name: 'Undo last publish' }))
    expect(posts).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Yes, undo' }))
    expect(posts).toEqual(['/undo-last'])
  })

  it('flags a wrong branch', async () => {
    status = { ...base, branch: 'feature' }
    render(<StatusStrip />)
    expect(await screen.findByText(/publishing needs main/)).toBeInTheDocument()
  })
})
