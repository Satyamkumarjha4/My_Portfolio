import { describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { useEdgeFade } from './useEdgeFade'

// A row 400px wide; its content `content` px.
const Row = ({ content }: { content: number }) => {
  const ref = useEdgeFade<HTMLDivElement>()
  return (
    <div
      data-testid="row"
      ref={(el) => {
        if (el) {
          Object.defineProperty(el, 'clientWidth', { configurable: true, value: 400 })
          Object.defineProperty(el, 'scrollWidth', { configurable: true, value: content })
        }
        ref(el)
      }}
    />
  )
}
const scrollTo = async (el: HTMLElement, left: number) => {
  el.scrollLeft = left
  await act(async () => {
    el.dispatchEvent(new Event('scroll'))
    await new Promise((r) => requestAnimationFrame(() => r(null)))
  })
}

describe('useEdgeFade', () => {
  it('marks nothing when the row fits', () => {
    const { getByTestId } = render(<Row content={400} />)
    expect(getByTestId('row')).not.toHaveAttribute('data-more')
  })

  it('marks the side that has more: the end at first, both mid-way, the start at the end', async () => {
    const { getByTestId } = render(<Row content={900} />)
    const row = getByTestId('row')
    expect(row).toHaveAttribute('data-more', 'end')
    await scrollTo(row, 200)
    expect(row).toHaveAttribute('data-more', 'both')
    await scrollTo(row, 500)
    expect(row).toHaveAttribute('data-more', 'start')
    await scrollTo(row, 0)
    expect(row).toHaveAttribute('data-more', 'end')
  })

  it('brings a focused chip clear of the fade (40px), and leaves one that is clear where it is', () => {
    const ChipRow = () => {
      const ref = useEdgeFade<HTMLDivElement>()
      return (
        <div data-testid="row" ref={ref}>
          <button>clear</button>
          <button>under the end</button>
          <button>under the start</button>
        </div>
      )
    }
    const { getByTestId, getByText } = render(<ChipRow />)
    const row = getByTestId('row')
    const box = (left: number, right: number) => ({ left, right, top: 0, bottom: 30, width: right - left, height: 30, x: left, y: 0, toJSON() {} }) as DOMRect
    row.getBoundingClientRect = () => box(0, 400)
    getByText('clear').getBoundingClientRect = () => box(100, 200)
    getByText('under the end').getBoundingClientRect = () => box(330, 420)
    getByText('under the start').getBoundingClientRect = () => box(-50, 30)
    const scrollBy = vi.mocked(row.scrollBy)
    scrollBy.mockClear()

    getByText('clear').focus()
    expect(scrollBy).not.toHaveBeenCalled()
    getByText('under the end').focus()
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 60, behavior: 'smooth' })
    getByText('under the start').focus()
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -90, behavior: 'smooth' })
  })
})
