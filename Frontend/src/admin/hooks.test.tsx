import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'

let rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
let failGet = false
vi.mock('./api', () => ({
  adminApi: {
    get: async (path: string) => {
      if (failGet) throw Object.assign(new Error('boom'), { response: { status: 500, data: { error: 'Cannot read file' } } })
      return { items: rows, path }
    },
  },
}))

import { PublishContext } from './publish/context'
import { getErrorMessage, useAdminResource } from './hooks'

const publish = vi.fn<(input: unknown) => Promise<boolean>>()
const wrapper = ({ children }: { children: ReactNode }) => (
  <PublishContext.Provider value={publish as never}>{children}</PublishContext.Provider>
)

beforeEach(() => {
  rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  failGet = false
  publish.mockReset()
})

describe('useAdminResource', () => {
  it('loads the content file through the local API', async () => {
    const { result } = renderHook(() => useAdminResource<{ id: string }>('projects'), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(3))
    expect(result.current.loading).toBe(false)
    expect(result.current.error).toBeNull()
  })

  it('shows a visible error when the dev API cannot be read', async () => {
    failGet = true
    const { result } = renderHook(() => useAdminResource<{ id: string }>('projects'), { wrapper })
    await waitFor(() => expect(result.current.error).toBe('Cannot read file'))
    expect(result.current.loading).toBe(false)
  })

  it('deletes exactly one selected row, through the publish dialog', async () => {
    publish.mockImplementation(async () => {
      rows = rows.filter((r) => r.id !== 'b')
      return true
    })
    const { result } = renderHook(() => useAdminResource<{ id: string }>('techStacks'), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(3))
    act(() => result.current.handleCheckbox('b'))
    await act(() => result.current.handleDelete())
    expect(publish).toHaveBeenCalledWith({ name: 'techStacks', action: 'delete', id: 'b' })
    expect(result.current.items.map((r) => r.id)).toEqual(['a', 'c'])
    expect(result.current.selected).toEqual([])
  })

  it('does nothing when zero or several rows are selected (one change per commit)', async () => {
    const { result } = renderHook(() => useAdminResource<{ id: string }>('projects'), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(3))
    await act(() => result.current.handleDelete())
    act(() => result.current.toggleAll(['a', 'b']))
    await act(() => result.current.handleDelete())
    expect(publish).not.toHaveBeenCalled()
  })

  it('keeps the selection and the row when the delete is cancelled', async () => {
    publish.mockResolvedValue(false)
    const { result } = renderHook(() => useAdminResource<{ id: string }>('projects'), { wrapper })
    await waitFor(() => expect(result.current.items).toHaveLength(3))
    act(() => result.current.handleCheckbox('a'))
    await act(() => result.current.handleDelete())
    expect(result.current.selected).toEqual(['a'])
    expect(result.current.items).toHaveLength(3)
  })
})

describe('getErrorMessage', () => {
  it('prefers the server message, then the Error message, then the fallback', () => {
    expect(getErrorMessage({ response: { data: { error: 'Nope' } } })).toBe('Nope')
    expect(getErrorMessage(new Error('plain'))).toBe('plain')
    expect(getErrorMessage('???', 'fallback')).toBe('fallback')
  })
})
