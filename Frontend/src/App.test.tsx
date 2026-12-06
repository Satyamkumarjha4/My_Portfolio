import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { MemoryRouter, useNavigate, type NavigateFunction } from 'react-router-dom'
import { ScrollToTop } from './App'

const scrollTo = () => vi.mocked(window.scrollTo)
const scrollIntoView = () => vi.mocked(Element.prototype.scrollIntoView)

let navigate: NavigateFunction
const Grab = () => {
  navigate = useNavigate()
  return null
}
const setScrollY = (y: number) => Object.defineProperty(window, 'scrollY', { value: y, configurable: true })
// The recorder saves on each scroll event (the frame wait keeps the helper close to a real scroll).
const scrolledTo = async (y: number) => {
  setScrollY(y)
  window.dispatchEvent(new Event('scroll'))
  await act(async () => {
    await new Promise((r) => requestAnimationFrame(() => r(null)))
  })
}

beforeEach(() => {
  sessionStorage.clear()
  scrollTo().mockClear()
  scrollIntoView().mockClear()
  setScrollY(0)
  document.body.innerHTML = ''
})

const setup = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <ScrollToTop />
      <Grab />
    </MemoryRouter>,
  )

describe('ScrollToTop', () => {
  it('takes over scroll restoration from the browser', () => {
    setup()
    expect(window.history.scrollRestoration).toBe('manual')
  })

  it('starts a new page at the top', () => {
    setup()
    act(() => navigate('/projects/binge'))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 0)
  })

  it('scrolls to the element named by a #fragment instead', () => {
    document.body.innerHTML = '<section id="about"></section>'
    setup()
    scrollTo().mockClear()
    act(() => navigate('/#about'))
    expect(scrollIntoView().mock.contexts).toEqual([document.getElementById('about')])
    expect(scrollTo()).not.toHaveBeenCalled()
  })

  it('falls back to the top for a #fragment that does not exist', () => {
    setup()
    act(() => navigate('/#nope'))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 0)
  })

  it('on Back, returns to where that page was scrolled to', async () => {
    setup()
    await scrolledTo(640)
    act(() => navigate('/projects/binge')) // a new page: top
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 0)
    await scrolledTo(120)
    act(() => navigate(-1)) // Back
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 640)
    act(() => navigate(1)) // Forward
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 120)
  })

  it('a scroll just before a navigation (a tap during a fling) is saved to the page it happened on', () => {
    setup()
    setScrollY(700)
    window.dispatchEvent(new Event('scroll'))
    act(() => navigate('/projects/binge')) // in the same frame: no animation frame in between
    setScrollY(0)
    act(() => navigate(-1))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 700)
  })

  it('on Back, also returns the timeline (which scrolls by itself on a desktop) to where it was', () => {
    document.body.innerHTML = '<ol data-line-scroll></ol>'
    const line = () => document.querySelector<HTMLElement>('[data-line-scroll]')!
    setup()
    line().scrollTop = 359
    line().dispatchEvent(new Event('scroll')) // an element's scroll does not bubble
    act(() => navigate('/projects/binge'))
    // The home page comes back with a new timeline, at its top.
    document.body.innerHTML = '<ol data-line-scroll></ol>'
    act(() => navigate(-1))
    expect(line().scrollTop).toBe(359)
    window.dispatchEvent(new Event('pagehide'))
    expect(Object.values(JSON.parse(sessionStorage.getItem('scroll-positions-line') ?? '{}'))).toContain(359)
  })

  it('prefers the saved position over the #fragment on Back (the user scrolled on from it)', async () => {
    document.body.innerHTML = '<section id="projects"></section>'
    setup('/#projects')
    await scrolledTo(900)
    act(() => navigate('/projects/binge'))
    scrollIntoView().mockClear()
    act(() => navigate(-1))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 900)
    expect(scrollIntoView()).not.toHaveBeenCalled()
  })

  it('does not restore on a normal (push) navigation to a page seen before', async () => {
    setup()
    await scrolledTo(500)
    act(() => navigate('/projects/binge'))
    act(() => navigate('/'))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 0)
  })

  it('stays put for a change that asks to (a filter of the line), and Back still restores', async () => {
    document.body.innerHTML = '<section id="journey"></section>'
    setup()
    await scrolledTo(1500)
    scrollTo().mockClear()
    act(() => navigate('/?show=projects#journey', { state: { keepScroll: true } }))
    expect(scrollTo()).not.toHaveBeenCalled()
    expect(scrollIntoView()).not.toHaveBeenCalled()
    await scrolledTo(1700)
    act(() => navigate(-1))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 1500)
    act(() => navigate(1))
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 1700)
  })

  it('keeps the positions in sessionStorage when the page is hidden, so a reload can restore them', async () => {
    setup()
    await scrolledTo(300)
    window.dispatchEvent(new Event('pagehide'))
    expect(Object.values(JSON.parse(sessionStorage.getItem('scroll-positions') ?? '{}'))).toContain(300)
  })

  it('removes its scroll listener when unmounted', async () => {
    const { unmount } = setup()
    unmount()
    const spy = vi.spyOn(window, 'addEventListener')
    await scrolledTo(10)
    expect(spy).not.toHaveBeenCalledWith('scroll', expect.anything(), expect.anything())
    spy.mockRestore()
  })
})

describe('reduced motion', () => {
  it('the pages that use framer-motion wrap it in <MotionConfig reducedMotion="user"> (MotionProvider)', async () => {
    const provider = await import('./ui/components/MotionProvider?raw')
    expect(provider.default).toMatch(/<MotionConfig reducedMotion="user">/)
    expect((await import('./admin/Page/Admin?raw')).default).toMatch(/<MotionProvider>/)
  })

  it('the home page and the case files do without framer-motion', async () => {
    for (const page of [await import('./App?raw'), await import('./ui/features/CaseFilePage?raw'), await import('./ui/components/casefile/CaseFile?raw')]) {
      expect(page.default).not.toMatch(/framer-motion|MotionProvider/)
    }
  })
})
