import { describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MockIntersectionObserver } from '../../test/intersection'
import { useScrollSpy } from './useScrollSpy'

const Spy = ({ ids, offset }: { ids: string[]; offset?: number }) => {
  const active = useScrollSpy(ids, offset)
  return <p data-testid="active">{active ?? 'none'}</p>
}

const Page = ({ ids }: { ids: string[] }) => (
  <>
    <Spy ids={ids} />
    {ids.map((id) => (
      <section key={id} id={id}>
        {id}
      </section>
    ))}
  </>
)

const el = (id: string) => document.getElementById(id) as HTMLElement
const observer = () => MockIntersectionObserver.live[0]
const active = () => screen.getByTestId('active').textContent

describe('useScrollSpy', () => {
  it('starts with nothing active and uses one observer for all the ids', () => {
    render(<Page ids={['a', 'b', 'c']} />)
    expect(active()).toBe('none')
    expect(MockIntersectionObserver.live).toHaveLength(1)
    expect([...observer().elements].map((e) => e.id)).toEqual(['a', 'b', 'c'])
  })

  it('reads from a band below the header: the margin follows the offset', () => {
    const { rerender } = render(<Page ids={['a']} />)
    expect(observer().rootMargin).toBe('-96px 0px -55% 0px')
    rerender(
      <>
        <Spy ids={['a']} offset={64} />
        <section id="a" />
      </>,
    )
    expect(MockIntersectionObserver.live.at(-1)?.rootMargin).toBe('-64px 0px -55% 0px')
  })

  it('follows the section in the band, and prefers the first one when two overlap', () => {
    render(<Page ids={['a', 'b', 'c']} />)
    act(() => observer().trigger([[el('b'), true]]))
    expect(active()).toBe('b')
    act(() => observer().trigger([[el('c'), true]]))
    expect(active()).toBe('b') // b comes first in the list
    act(() => observer().trigger([[el('b'), false]]))
    expect(active()).toBe('c')
  })

  it('keeps the last value when no section is in the band', () => {
    render(<Page ids={['a', 'b']} />)
    act(() => observer().trigger([[el('a'), true]]))
    act(() => observer().trigger([[el('a'), false]]))
    expect(active()).toBe('a')
  })

  it('does not re-render when the same section is reported again', () => {
    let renders = 0
    const Counting = () => {
      renders++
      return <Spy ids={['a', 'b']} />
    }
    render(
      <>
        <Counting />
        <section id="a" />
        <section id="b" />
      </>,
    )
    act(() => observer().trigger([[el('a'), true]]))
    const after = renders
    act(() => observer().trigger([[el('a'), true]]))
    act(() => observer().trigger([[el('b'), true]])) // a is still first
    expect(renders).toBe(after)
  })

  it('ignores ids that are not on the page, and does nothing without any', () => {
    render(<Page ids={['a']} />)
    const { unmount } = render(<Spy ids={['missing']} />)
    unmount()
    render(<Spy ids={[]} />)
    expect(MockIntersectionObserver.live).toHaveLength(1)
  })

  it('disconnects on unmount', () => {
    const { unmount } = render(<Page ids={['a']} />)
    const o = observer()
    unmount()
    expect(o.disconnected).toBe(true)
  })
})
