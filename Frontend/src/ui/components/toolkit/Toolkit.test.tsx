import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import Toolkit from './Toolkit'
import LineSection from '../line/LineSection'
import { LINE_CONTENT, TOOLKIT } from '../line/data'
import { buildLine, skillUsage } from '../../../content/line'

let location = { search: '', hash: '' }
const Probe = () => {
  location = useLocation()
  return null
}

const renderPage = (url = '/') =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <LineSection />
      <Toolkit />
      <Probe />
    </MemoryRouter>,
  )

const toolkit = () => document.getElementById('toolkit') as HTMLElement
const esc = (name: string) => name.replace(/[.+/]/g, '\\$&')
const skill = (name: string) => within(toolkit()).getByRole('button', { name: new RegExp(`^${esc(name)}\\s*\\d+\\s*entr`) })
const live = () => [...document.querySelectorAll('[aria-live="polite"]')].at(-1) as HTMLElement
const uses = skillUsage(LINE_CONTENT)
const shownFor = (s: string) => buildLine(LINE_CONTENT, { skill: s }).rows.filter((r) => (r.type === 'stop' || r.type === 'branch') && r.card.source !== 'now').length

beforeEach(() => vi.mocked(Element.prototype.scrollIntoView).mockClear())

describe('My toolkit', () => {
  it('lists the groups in the order of the content, with "Also familiar" as plain text', () => {
    renderPage()
    expect(screen.getByRole('heading', { level: 2, name: 'My toolkit' })).toBeInTheDocument()
    const groups = TOOLKIT.filter((g) => g.name !== 'Also familiar')
    expect(within(toolkit()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(groups.map((g) => g.name))
    const also = TOOLKIT.find((g) => g.name === 'Also familiar')!
    for (const name of also.skills) {
      expect(within(toolkit()).queryByRole('button', { name: new RegExp(`^${esc(name)}(,|$)`) })).not.toBeInTheDocument()
      expect(toolkit()).toHaveTextContent(name)
    }
  })

  it('shows how many entries of the line use each skill', () => {
    renderPage()
    expect(skill('LangGraph')).toHaveTextContent(`LangGraph ${uses('LangGraph')} entries`)
    expect(skill('Python')).toHaveTextContent(`Python ${uses('Python')} entries`)
    expect(uses('LangGraph')).toBe(shownFor('LangGraph'))
  })

  it('filters my journey by a skill, brings the journey into view, and announces what is left', async () => {
    renderPage('/?show=projects')
    await userEvent.click(skill('LangGraph'))
    expect(new URLSearchParams(location.search).get('skill')).toBe('LangGraph')
    expect(new URLSearchParams(location.search).get('show')).toBeNull()
    expect(location.hash).toBe('#journey')
    expect(skill('LangGraph')).toHaveAttribute('aria-pressed', 'true')
    expect(vi.mocked(Element.prototype.scrollIntoView).mock.contexts).toContain(document.getElementById('journey'))
    expect(live()).toHaveTextContent(`Showing ${shownFor('LangGraph')} entries where I used LangGraph.`)
  })

  it('clears the skill when tapped again', async () => {
    renderPage('/?skill=LangGraph')
    expect(skill('LangGraph')).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(skill('LangGraph'))
    expect(new URLSearchParams(location.search).get('skill')).toBeNull()
    expect(skill('LangGraph')).toHaveAttribute('aria-pressed', 'false')
  })

  it('shows a skill picked on the journey as pressed, whatever its spelling', () => {
    renderPage('/?skill=langgraph')
    expect(skill('LangGraph')).toHaveAttribute('aria-pressed', 'true')
  })
})
