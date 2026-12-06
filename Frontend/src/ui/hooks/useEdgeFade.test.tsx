import { describe, expect, it } from 'vitest'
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
})
