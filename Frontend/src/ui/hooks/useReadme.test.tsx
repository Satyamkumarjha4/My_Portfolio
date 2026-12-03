import { describe, expect, it } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { loadReadme, useReadme } from './useReadme'

describe('loadReadme', () => {
  it('loads the cache file of a project by slug', async () => {
    const c = await loadReadme('movie')
    expect(c).toMatchObject({ slug: 'movie', status: 'ok' })
    expect(c?.html?.length).toBeGreaterThan(1000)
  })
  it('gives null for a slug with no cache file, and cannot be steered to another path', async () => {
    expect(await loadReadme('unknown')).toBeNull()
    expect(await loadReadme('../projects')).toBeNull()
    expect(await loadReadme('movie/../car')).toBeNull()
  })
})

describe('useReadme', () => {
  it('is undefined while loading and then the cache', async () => {
    const { result } = renderHook(() => useReadme('car'))
    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toMatchObject({ slug: 'car' }))
  })
  it('is null when there is no slug or no file', async () => {
    expect(renderHook(() => useReadme(undefined)).result.current).toBeNull()
    const { result } = renderHook(() => useReadme('nope'))
    await waitFor(() => expect(result.current).toBeNull())
  })
  it('does not show the previous project\'s README while the next one loads', async () => {
    const { result, rerender } = renderHook(({ slug }) => useReadme(slug), { initialProps: { slug: 'movie' } })
    await waitFor(() => expect(result.current).toMatchObject({ slug: 'movie' }))
    rerender({ slug: 'car' })
    expect(result.current).toBeUndefined()
    await waitFor(() => expect(result.current).toMatchObject({ slug: 'car' }))
  })
})
