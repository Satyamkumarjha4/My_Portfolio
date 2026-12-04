import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import VideoFacade from './VideoFacade'

const thirdParty = () =>
  [...document.querySelectorAll('iframe, img, script, link, video, source')].filter((el) =>
    /youtube|ytimg|google/i.test(el.getAttribute('src') ?? el.getAttribute('href') ?? ''),
  )

afterEach(() => vi.restoreAllMocks())

describe('the demo video facade', () => {
  it('loads nothing from YouTube or Google before the click: no frame, no thumbnail, no script, no fetch', () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    render(<VideoFacade youtubeId="dQw4w9WgXcQ" title="Socra demo" />)
    expect(screen.getByRole('button', { name: /Play the demo: Socra demo/ })).toBeInTheDocument()
    expect(document.querySelector('iframe')).toBeNull()
    expect(thirdParty()).toEqual([])
    expect(fetchSpy).not.toHaveBeenCalled()
  })

  it('puts in the youtube-nocookie player only when asked', async () => {
    render(<VideoFacade youtubeId="dQw4w9WgXcQ" title="Socra demo" />)
    await userEvent.click(screen.getByRole('button', { name: /Play the demo/ }))
    const frame = screen.getByTitle('Socra demo')
    expect(frame.tagName).toBe('IFRAME')
    expect(frame).toHaveAttribute('src', 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0')
    expect(screen.queryByRole('button', { name: /Play the demo/ })).not.toBeInTheDocument()
  })

  it('shows nothing for an id that is not a YouTube id', () => {
    const { container } = render(<VideoFacade youtubeId={'x"><script>'} title="Bad" />)
    expect(container).toBeEmptyDOMElement()
  })
})
