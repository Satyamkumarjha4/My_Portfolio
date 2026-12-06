import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import BackToTop from './BackToTop'
import TopBar from './TopBar'
import * as glide from '../../utils/glide'

// A hero 800px tall with its heading, as on the home page.
const renderPage = () =>
  render(
    <>
      <section id="top">
        <h1 id="hero-name" tabIndex={-1}>
          Satyam
        </h1>
      </section>
      <BackToTop />
    </>,
  )

const scrollTo = async (y: number) => {
  Object.defineProperty(window, 'scrollY', { configurable: true, value: y })
  await act(async () => {
    window.dispatchEvent(new Event('scroll'))
    await new Promise((r) => requestAnimationFrame(() => r(null)))
  })
}

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.id === 'top' ? 800 : 48
  })
})
afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 })
})

describe('the Back to the top button', () => {
  it('is a button named and titled “Back to the top”, with an icon the screen reader skips', () => {
    renderPage()
    const button = screen.getByRole('button', { name: 'Back to the top' })
    expect(button).toHaveAttribute('type', 'button')
    expect(button).toHaveAttribute('title', 'Back to the top')
    expect(button.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows only once the page is past the hero, and hides again on it', async () => {
    renderPage()
    const button = screen.getByRole('button', { name: 'Back to the top' })
    await scrollTo(0)
    expect(button).not.toHaveAttribute('data-shown')
    await scrollTo(400)
    expect(button).not.toHaveAttribute('data-shown')
    await scrollTo(800)
    expect(button).toHaveAttribute('data-shown')
    await scrollTo(100)
    expect(button).not.toHaveAttribute('data-shown')
  })

  it('glides to the top of the page (the site’s glide) and puts focus on the hero’s heading', async () => {
    const glideTo = vi.spyOn(glide, 'glideTo').mockImplementation(() => undefined)
    renderPage()
    await scrollTo(2000)
    await userEvent.click(screen.getByRole('button', { name: 'Back to the top' }))
    expect(glideTo).toHaveBeenCalledWith(0)
    expect(window.scrollTo).not.toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
    expect(document.activeElement).toBe(document.getElementById('hero-name'))
  })

  it('works from the keyboard: Enter and Space', async () => {
    const glideTo = vi.spyOn(glide, 'glideTo').mockImplementation(() => undefined)
    renderPage()
    const button = screen.getByRole('button', { name: 'Back to the top' })
    for (const key of ['{Enter}', ' ']) {
      button.focus()
      await userEvent.keyboard(key)
    }
    expect(glideTo).toHaveBeenCalledTimes(2)
    expect(document.activeElement).toBe(document.getElementById('hero-name'))
  })
})

describe('the phone menu', () => {
  it('marks <html data-menu-open> while it is open, so the button can hide', () => {
    render(
      <MemoryRouter>
        <TopBar sticky />
      </MemoryRouter>,
    )
    const html = document.documentElement
    expect(html).not.toHaveAttribute('data-menu-open')
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(html).toHaveAttribute('data-menu-open')
    fireEvent.click(screen.getByRole('button', { name: 'Close menu' }))
    expect(html).not.toHaveAttribute('data-menu-open')
  })
})
