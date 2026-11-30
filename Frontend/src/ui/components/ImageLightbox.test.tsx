import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { ImageLightbox } from './ImageLightbox'

const images = [
  { src: '/a.png', alt: 'First', caption: 'Caption one' },
  { src: '/b.png', alt: 'Second' },
  { src: '/c.png', alt: 'Third' },
]

const Harness = ({ list = images, onClose = () => undefined }: { list?: typeof images; onClose?: () => void }) => {
  const [index, setIndex] = useState(0)
  return <ImageLightbox images={list} index={index} onIndexChange={setIndex} onClose={onClose} />
}

describe('ImageLightbox', () => {
  it('is a labelled modal dialog showing the image and its caption', () => {
    render(<Harness />)
    expect(screen.getByRole('dialog', { name: 'Image 1 of 3' })).toHaveAttribute('aria-modal', 'true')
    expect(screen.getByRole('img', { name: 'First' })).toHaveAttribute('src', '/a.png')
    expect(screen.getByText('Caption one')).toBeInTheDocument()
  })

  it('closes on Escape, on the close button and on a click outside the image', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<Harness onClose={onClose} />)
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole('button', { name: 'Close image' }))
    expect(onClose).toHaveBeenCalledTimes(2)
    await user.click(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledTimes(3)
    await user.click(screen.getByRole('img'))
    expect(onClose).toHaveBeenCalledTimes(3) // clicking the picture does not close it
  })

  it('steps with the buttons and the arrow keys, wrapping at both ends', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Next image' }))
    expect(screen.getByRole('img', { name: 'Second' })).toBeInTheDocument()
    await user.keyboard('{ArrowRight}{ArrowRight}')
    expect(screen.getByRole('img', { name: 'First' })).toBeInTheDocument()
    await user.keyboard('{ArrowLeft}')
    expect(screen.getByRole('img', { name: 'Third' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Previous image' }))
    expect(screen.getByRole('img', { name: 'Second' })).toBeInTheDocument()
  })

  it('has no stepping controls for a single image', () => {
    render(<Harness list={[images[0]]} />)
    expect(screen.queryByRole('button', { name: 'Next image' })).not.toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Image' })).toBeInTheDocument()
  })

  it('moves focus into the dialog, and back to the opener when it closes', async () => {
    const user = userEvent.setup()
    const Opener = () => {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)}>open</button>
          {open && <ImageLightbox images={images} index={0} onIndexChange={() => undefined} onClose={() => setOpen(false)} />}
        </>
      )
    }
    render(<Opener />)
    await user.click(screen.getByRole('button', { name: 'open' }))
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'open' })).toHaveFocus()
  })

  it('refuses a javascript: image source', () => {
    render(<Harness list={[{ src: 'javascript:alert(1)', alt: 'bad' }]} />)
    expect(screen.getByRole('img', { name: 'bad' })).toHaveAttribute('src', '#')
  })
})
