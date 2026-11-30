import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import Section from './Section'

describe('Section', () => {
  it('is a region named by its h2, which is focusable but not in the tab order', () => {
    render(<Section id="skills" title="My Skills"><p>content</p></Section>)
    const region = screen.getByRole('region', { name: 'My Skills' })
    expect(region).toHaveAttribute('id', 'skills')
    const heading = screen.getByRole('heading', { level: 2, name: 'My Skills' })
    expect(region).toHaveAttribute('aria-labelledby', heading.id)
    expect(heading).toHaveAttribute('tabindex', '-1')
    heading.focus()
    expect(heading).toHaveFocus()
    expect(region).toContainElement(screen.getByText('content'))
  })

  it('adds no scroll margin of its own: the room for the fixed header is html scroll-padding-top, and both together would double it', () => {
    render(<Section id="a" title="A">x</Section>)
    expect(screen.getByRole('region').className).not.toContain('scroll-m')
  })

  it('shows an optional subtitle, and nothing when there is none', () => {
    const { rerender } = render(<Section id="a" title="A" subtitle="Sub">x</Section>)
    expect(screen.getByText('Sub')).toBeInTheDocument()
    rerender(<Section id="a" title="A">x</Section>)
    expect(screen.queryByText('Sub')).not.toBeInTheDocument()
  })

  it('reveals once: it is mounted hidden and slightly lowered, then shown (the IntersectionObserver is mocked here, so it stays hidden)', () => {
    render(<Section id="a" title="A">x</Section>)
    expect(screen.getByRole('region').style.opacity).toBe('0')
  })
})
