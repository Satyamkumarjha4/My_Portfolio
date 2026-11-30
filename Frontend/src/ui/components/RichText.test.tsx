import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RichText } from './RichText'
import { parseRichText } from './richText'
import { CaseStudy } from './CaseStudy'

describe('parseRichText', () => {
  it('splits paragraphs on blank lines and keeps single line breaks inside one', () => {
    expect(parseRichText('One\ntwo\n\n\nThree')).toEqual([
      { kind: "paragraph", text: 'One\ntwo' },
      { kind: "paragraph", text: 'Three' },
    ])
  })

  it('reads "## " as a heading', () => {
    expect(parseRichText('## Problem\n\nText')).toEqual([
      { kind: "heading", text: 'Problem' },
      { kind: "paragraph", text: 'Text' },
    ])
  })

  it('groups consecutive "- " lines into one list, also right after a paragraph or heading', () => {
    expect(parseRichText('Intro\n- a\n- b\n\n## H\n- c')).toEqual([
      { kind: "paragraph", text: 'Intro' },
      { kind: "list", items: ['a', 'b'] },
      { kind: "heading", text: 'H' },
      { kind: "list", items: ['c'] },
    ])
  })

  it('ends a list at the first line that is not a bullet', () => {
    expect(parseRichText('- a\n- b\nafter')).toEqual([
      { kind: "list", items: ['a', 'b'] },
      { kind: "paragraph", text: 'after' },
    ])
  })

  it('does not treat a lone dash, "##" without text or mid-line markers as markup', () => {
    expect(parseRichText('-\n##\na - b ## c')).toEqual([{ kind: "paragraph", text: '-\n##\na - b ## c' }])
  })

  it('ignores empty input, whitespace and CRLF line endings', () => {
    expect(parseRichText('')).toEqual([])
    expect(parseRichText('  \n\n  ')).toEqual([])
    expect(parseRichText('a\r\n\r\nb')).toEqual([{ kind: "paragraph", text: 'a' }, { kind: "paragraph", text: 'b' }])
  })
})

describe('RichText', () => {
  it('renders headings at the requested level, paragraphs and lists', () => {
    render(<RichText text={'## Why\n\nBecause.\n\n- one\n- two'} headingLevel={3} />)
    expect(screen.getByRole('heading', { level: 3, name: 'Why' })).toBeInTheDocument()
    expect(screen.getByText('Because.')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['one', 'two'])
  })

  it('never turns text into HTML', () => {
    const { container } = render(<RichText text={'<img src=x onerror=alert(1)> <script>x()</script>'} />)
    expect(container.querySelector('img, script')).toBeNull()
    expect(container).toHaveTextContent('<img src=x onerror=alert(1)> <script>x()</script>')
  })

  it('renders nothing at all for blank text (no empty wrapper)', () => {
    const { container } = render(<RichText text={'  \n\n '} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('CaseStudy', () => {
  it('still renders the deprecated case-study text inside a collapsed details, now with bullets', () => {
    const { container } = render(<CaseStudy title="X" text={'## Problem\n\nText\n\n- a'} />)
    expect(container.querySelector('details')).not.toHaveAttribute('open')
    expect(screen.getByRole('heading', { level: 4, name: 'Problem' })).toBeInTheDocument()
    expect(screen.getByText('a').tagName).toBe('LI')
  })
})
