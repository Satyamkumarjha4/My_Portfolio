import { describe, expect, it, vi } from 'vitest'
import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router-dom'
import App from '../../App'
import CaseFilePage from './CaseFilePage'
import { animations } from '../../test/animate'

// The current URL and history state, so tests can see where the page sent the visitor.
let location = { pathname: '', search: '', hash: '', state: null as unknown }
const Probe = () => {
  location = useLocation()
  return null
}

type Entry = string | { pathname: string; search?: string; state?: unknown }
const renderFile = (entry: Entry) =>
  render(
    <MemoryRouter initialEntries={[entry]}>
      <CaseFilePage />
      <Probe />
    </MemoryRouter>,
  )
// The whole app: the case files load on demand, so wait for them.
const renderApp = async (entry: Entry, ready: () => Promise<unknown>) => {
  const view = render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <Probe />
    </MemoryRouter>,
  )
  await ready()
  return view
}

// The case-file chunk loads on demand: under a busy full test run the import can take over a second.
const LAZY = { timeout: 5000 }

const sheetTabs = () => within(screen.getByRole('tablist', { name: 'Sheets' })).getAllByRole('tab')
const selected = () => sheetTabs().find((t) => t.getAttribute('aria-selected') === 'true')!
const tab = (name: RegExp) => within(screen.getByRole('tablist', { name: 'Sheets' })).getByRole('tab', { name })
const panel = () => screen.getByRole('tabpanel')
const backToLine = () => screen.getByRole('link', { name: /Back to my journey/ })

describe('a case file: sheets per kind', () => {
  it.each([
    ['/projects/socra', 'P-10 · Socra', ['01 Cover', '02 Stack', '03 Brief', '04 README', '05 Evidence']],
    ['/projects/ttt', 'P-04 · Tic-Tac-Toe', ['01 Cover', '02 Stack', '03 Evidence']],
    ['/work/astro', 'W-02 · Astroraaga AI', ['01 Cover', '02 Files']],
    ['/work/astro/gateway', 'W-02 / D · API gateway', ['01 Cover', '02 Stack', '03 Learned']],
    ['/file/cbs8', 'H-05 · hackCBS 8.0', ['01 Cover', '02 Brief']],
    ['/file/pyds', 'C-03 · Python for Data Science', ['01 Cover', '02 Brief']],
    ['/file/ion/', 'M-04 · ION Group', ['01 Cover', '02 Brief']],
  ])('%s: "%s" with %j', (path, heading, tabs) => {
    renderFile(path)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(heading)
    expect(sheetTabs().map((t) => t.textContent)).toEqual(tabs)
    expect(selected()).toHaveTextContent('Cover')
    expect(document.title).toMatch(/ \| Satyam Kumar Jha$/)
  })

  it('opens on the cover: subject, title, tagline, the form fields, the tags and the stamp', () => {
    renderFile('/projects/socra')
    const cover = panel()
    expect(within(cover).getByText('SUBJECT')).toBeInTheDocument()
    expect(within(cover).getByRole('heading', { level: 2, name: 'Socra' })).toBeInTheDocument()
    expect(within(cover).getByText('OPENED').nextElementSibling).toHaveTextContent('Sep 2026')
    expect(within(within(cover).getByRole('list', { name: 'Tags' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual(['LangGraph', 'Django', 'Next.js', 'Celery', 'PostgreSQL'])
    expect(within(cover).getByText('ACTIVE INVESTIGATION')).toBeInTheDocument()
    expect(screen.getByText((_, el) => el?.tagName === 'SPAN' && el.textContent === 'FILE NO. P-10')).toBeInTheDocument()
    expect(screen.getByText('SHEET 1 OF 5 · COVER')).toBeInTheDocument()
  })

  it.each([
    ['/projects/dbllm', 'CASE SOLVED'],
    ['/projects/ttt', 'LEARNING FILE'],
    ['/work/astro', 'RESTRICTED FILE'],
    ['/file/cbs8', 'ON RECORD'],
    ['/file/ion', 'UNDER CONSTRUCTION'],
  ])('%s is stamped %s', (path, stamp) => {
    renderFile(path)
    expect(within(panel()).getByText(stamp)).toBeInTheDocument()
  })

  it('a major project: the stack table beside the architecture as a metro line, and the brief', async () => {
    renderFile('/projects/socra?sheet=stack')
    expect(within(panel()).getByRole('columnheader', { name: 'TECHNOLOGY' })).toBeInTheDocument()
    expect(within(panel()).getByRole('cell', { name: 'The API and sign-in' })).toBeInTheDocument()
    const metro = within(panel()).getByRole('list', { name: 'How it works, in order' })
    expect(within(metro).getAllByRole('listitem')[0]).toHaveTextContent('Load context')
    await userEvent.click(tab(/Brief/))
    for (const h of ['THE PROBLEM', 'THE APPROACH', 'HIGHLIGHTS', 'WHAT I LEARNED', 'NUMBERS']) expect(within(panel()).getByRole('heading', { name: h })).toBeInTheDocument()
    expect(within(panel()).getByText('Design and build, solo')).toBeInTheDocument() // the facts
  })

  it.each(['/projects/socra?sheet=stack', '/projects/dbllm?sheet=brief', '/work/astro?sheet=files', '/work/astro/gateway?sheet=learned', '/file/cbs8?sheet=brief'])(
    '%s keeps the heading outline in order: h1 file, h2 sheet, then h3 sections',
    (path) => {
      renderFile(path)
      const levels = screen.getAllByRole('heading').map((h) => Number(h.tagName.slice(1)))
      expect(levels[0]).toBe(1)
      expect(levels[1]).toBe(2)
      levels.forEach((l, i) => i > 0 && expect(l - levels[i - 1], path).toBeLessThanOrEqual(1))
    },
  )

  it('leaves out Numbers when a project has none', () => {
    renderFile('/projects/dbllm?sheet=brief')
    expect(within(panel()).queryByRole('heading', { name: 'NUMBERS' })).not.toBeInTheDocument()
  })

  it('a learning project: the concepts it taught under the stack table', () => {
    renderFile('/projects/ttt?sheet=stack')
    expect(within(panel()).getByRole('heading', { name: 'CONCEPTS I LEARNED' })).toBeInTheDocument()
    expect(within(panel()).getByText('Minimax search')).toBeInTheDocument()
  })

  it('a case file: stack and topics as tags with the company-work line, then what was learned and the flow', async () => {
    renderFile('/work/astro/gateway?sheet=stack')
    expect(within(within(panel()).getByRole('list', { name: 'Stack' })).getByText('FastAPI')).toBeInTheDocument()
    expect(within(within(panel()).getByRole('list', { name: 'Topics' })).getByText('Circuit breaking')).toBeInTheDocument()
    expect(within(panel()).getByText('Company work: no internal code, data, client names or figures.')).toBeInTheDocument()
    await userEvent.click(tab(/Learned/))
    for (const h of ['WHAT I LEARNED', 'ARCHITECTURE DECISIONS', 'THE FLOW']) expect(within(panel()).getByRole('heading', { name: h })).toBeInTheDocument()
    expect(within(within(panel()).getByRole('list', { name: 'The flow, in order' })).getAllByRole('listitem')).toHaveLength(8)
  })

  it('a hackathon: overview and facts; a certificate: its credential link', () => {
    const { unmount } = renderFile('/file/cbs8?sheet=brief')
    expect(within(panel()).getByText(/We built WorkersHub/)).toBeInTheDocument()
    expect(within(panel()).getByText('Lead, presentation, AI')).toBeInTheDocument()
    unmount()
    renderFile('/file/pyds?sheet=brief')
    const link = within(panel()).getByRole('link', { name: /View the certificate/ })
    expect(link).toHaveAttribute('href', expect.stringMatching(/^https:\/\/drive\.google\.com\//))
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })
})

describe('a case file: the sheet is in the URL', () => {
  it('opens the sheet the URL names, and writes the sheet chosen back to it', async () => {
    renderFile('/projects/socra?sheet=evidence')
    expect(selected()).toHaveTextContent('Evidence')
    await userEvent.click(tab(/Stack/))
    expect(location.search).toBe('?sheet=stack')
    expect(selected()).toHaveTextContent('Stack')
    await userEvent.click(tab(/Cover/))
    expect(location.search).toBe('')
  })

  it('falls back to the cover for a sheet the file does not have', () => {
    renderFile('/work/astro?sheet=readme')
    expect(selected()).toHaveTextContent('Cover')
  })

  it('keeps the way back to the line when the sheet changes', async () => {
    renderFile({ pathname: '/file/cbs8', state: { lineSearch: '?show=hackathons' } })
    await userEvent.click(tab(/Brief/))
    expect(backToLine()).toHaveAttribute('href', '/?show=hackathons#journey-timeline-cbs8')
  })

  it('steps through the sheets with the buttons under the paper', async () => {
    renderFile('/projects/ttt')
    expect(screen.getByRole('button', { name: 'Previous sheet' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
    expect(selected()).toHaveTextContent('Stack')
    // Focus goes to the new sheet's heading, so a screen reader starts reading the new sheet.
    expect(screen.getByRole('heading', { level: 2, name: 'Stack' })).toHaveFocus()
    await userEvent.click(screen.getByRole('button', { name: 'Previous sheet' }))
    expect(selected()).toHaveTextContent('Cover')
    expect(screen.getByRole('heading', { level: 2, name: 'Tic-Tac-Toe' })).toHaveFocus()
  })
})

describe('a case file: the tabs follow the WAI-ARIA tabs pattern', () => {
  it('has one tab stop; the arrow keys move and wrap, Home and End jump to the ends', async () => {
    renderFile('/projects/socra')
    const user = userEvent.setup()
    expect(sheetTabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1])
    expect(selected()).toHaveAttribute('aria-controls', panel().id)
    expect(panel()).toHaveAttribute('aria-labelledby', selected().id)
    selected().focus()
    await user.keyboard('{ArrowRight}')
    expect(tab(/Stack/)).toHaveFocus()
    expect(tab(/Stack/)).toHaveAttribute('aria-selected', 'true')
    expect(location.search).toBe('?sheet=stack')
    await user.keyboard('{End}')
    expect(tab(/Evidence/)).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(tab(/Cover/)).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(tab(/Evidence/)).toHaveFocus()
    await user.keyboard('{Home}')
    expect(tab(/Cover/)).toHaveFocus()
    expect(sheetTabs().map((t) => t.tabIndex)).toEqual([0, -1, -1, -1, -1])
  })

  it('Tab moves from the selected tab into the sheet, whose content scrolls with the keyboard', async () => {
    renderFile('/file/cbs8')
    const user = userEvent.setup()
    selected().focus()
    await user.tab()
    const region = screen.getByRole('region', { name: 'Sheet content' })
    expect(region).toHaveFocus()
    expect(region).toContainElement(panel())
  })
})

describe('a case file: the README sheet', () => {
  it("says the README isn't published yet, with no link, when there is no repository (Socra)", () => {
    renderFile('/projects/socra?sheet=readme')
    expect(within(panel()).getByText('The README isn’t published yet.')).toBeInTheDocument()
    expect(within(panel()).queryByRole('link')).not.toBeInTheDocument()
  })

  it('says so with the repository link when the README is switched off but the code is public (MedPredict AI)', () => {
    renderFile('/projects/med?sheet=readme')
    expect(within(panel()).getByText('The README isn’t published yet.')).toBeInTheDocument()
    expect(within(panel()).getByRole('link', { name: /readme\.md · Med_Predict/ })).toHaveAttribute('href', 'https://github.com/Satyamkumarjha4/Med_Predict')
  })

  it('shows the cached README on the paper (DBLLM)', async () => {
    renderFile('/projects/dbllm?sheet=readme')
    expect(await within(panel()).findByText(/Talk to your database in plain English/)).toBeInTheDocument()
    expect(panel().querySelector('.readme')).not.toBeNull()
    expect(within(panel()).getByRole('link', { name: /README\.md · DBLLM/ })).toHaveAttribute('href', 'https://github.com/Satyamkumarjha4/DBLLM/blob/main/README.md')
  })
})

describe('a case file: evidence', () => {
  it('lays the screenshots out as prints that open the lightbox, with real alt text, loaded lazily at two sizes', async () => {
    renderFile('/projects/socra?sheet=evidence')
    const images = within(panel()).getAllByRole('img')
    expect(images).toHaveLength(2)
    expect(images[0]).toHaveAttribute('alt', expect.stringContaining('quick check on binary search'))
    expect(images[0]).toHaveAttribute('loading', 'lazy')
    expect(images[0]).toHaveAttribute('srcset', '/project_images/socra/1-800.webp 800w, /project_images/socra/1.webp 1600w')
    await userEvent.click(within(panel()).getAllByRole('button', { name: /^Enlarge:/ })[1])
    expect(screen.getByRole('dialog', { name: 'Image 2 of 2' })).toBeInTheDocument()
  })

  it('says when there is no public link (Socra), and shows a note among the links as plain text (Movie Buddy)', () => {
    const { unmount } = renderFile('/projects/socra?sheet=evidence')
    expect(within(panel()).getByText('No public link for this one.')).toBeInTheDocument()
    unmount()
    renderFile('/projects/movie?sheet=evidence')
    expect(within(panel()).getByRole('link', { name: /Live app/ })).toHaveAttribute('href', 'https://movie-recomendation-system-skj.streamlit.app/')
    const note = within(panel()).getByText('This product uses the TMDB API but is not endorsed or certified by TMDB.')
    expect(note.closest('a')).toBeNull()
  })
})

describe('a case file: next file', () => {
  it('on the last sheet, links to the next file of the same kind in the order of the line', () => {
    renderFile('/projects/socra?sheet=evidence')
    expect(screen.queryByRole('button', { name: 'Next sheet' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Next file →: MedPredict AI' })).toHaveAttribute('href', '/projects/med')
  })

  it('shows "Next sheet" before the last sheet', () => {
    renderFile('/file/cbs8')
    expect(screen.getByRole('button', { name: 'Next sheet' })).toBeEnabled()
    expect(screen.queryByRole('link', { name: /Next file/ })).not.toBeInTheDocument()
  })

  it('carries the way back to the line to the next file', async () => {
    renderFile({ pathname: '/file/cn26', search: '?sheet=brief', state: { lineSearch: '?show=hackathons' } })
    await userEvent.click(screen.getByRole('link', { name: /Next file/ }))
    expect(location.pathname).toBe('/file/cbs8')
    expect(location.state).toEqual({ lineSearch: '?show=hackathons' })
    expect(backToLine()).toHaveAttribute('href', '/?show=hackathons#journey-timeline-cbs8')
  })
})

describe('a case file: back to the line', () => {
  it('returns to the filters the visitor came with, at the row of the file', () => {
    renderFile({ pathname: '/projects/dbllm', state: { lineSearch: '?show=projects&skill=LangGraph' } })
    expect(backToLine()).toHaveAttribute('href', '/?show=projects&skill=LangGraph#journey-project-dbllm')
  })

  it('keeps the filters but opens the line at its top when they hide the row (after Next file)', () => {
    renderFile({ pathname: '/projects/med', state: { lineSearch: '?show=projects&skill=LangGraph' } })
    expect(backToLine()).toHaveAttribute('href', '/?show=projects&skill=LangGraph#journey')
  })

  it('from a direct visit, goes to the row in Highlights, or in Everything when only Everything shows it', () => {
    const { unmount } = renderFile('/projects/socra')
    expect(backToLine()).toHaveAttribute('href', '/#journey-project-socra')
    unmount()
    renderFile('/projects/ttt')
    expect(backToLine()).toHaveAttribute('href', '/?view=all#journey-project-ttt')
  })

  it('opens the line on that row, with its link focused (whole app)', async () => {
    const user = userEvent.setup()
    await renderApp('/?show=hackathons', async () => screen.findByRole('list', { name: 'My journey, newest first' }))
    await user.click(screen.getByRole('link', { name: /hackCBS 8\.0/ }))
    await screen.findByRole('heading', { level: 1, name: /hackCBS 8\.0/ }, LAZY)
    expect(location.state).toEqual({ lineSearch: '?show=hackathons' })
    await user.click(backToLine())
    expect(`${location.pathname}${location.search}${location.hash}`).toBe('/?show=hackathons#journey-timeline-cbs8')
    const row = document.getElementById('journey-timeline-cbs8')!
    expect(row).not.toBeNull()
    expect(within(row).getByRole('link')).toHaveFocus()
    expect(screen.getByRole('button', { name: /Hackathons/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('company → case file → back to the company file, and still back to the line from there', async () => {
    const user = userEvent.setup()
    await renderApp({ pathname: '/work/astro', state: { lineSearch: '?show=career' } }, async () => screen.findByRole('heading', { level: 1, name: /Astroraaga AI/ }, LAZY))
    await user.click(tab(/Files/))
    expect(location.search).toBe('?sheet=files')
    const files = within(panel()).getAllByRole('link')
    expect(files.map((a) => a.getAttribute('href'))).toEqual(['/work/astro/jyotiq', '/work/astro/poco', '/work/astro/core', '/work/astro/gateway', '/work/astro/dwh'])
    await user.click(within(panel()).getByRole('link', { name: /^W-02 \/ D/ }))
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('W-02 / D · API gateway')
    expect(backToLine()).toHaveAttribute('href', '/?show=career#journey-work-astro')
    await user.click(screen.getByRole('link', { name: 'Back to the Astroraaga AI file' }))
    expect(`${location.pathname}${location.search}`).toBe('/work/astro?sheet=files')
    expect(selected()).toHaveTextContent('Files')
    expect(backToLine()).toHaveAttribute('href', '/?show=career#journey-work-astro')
  })
})

describe('a case file: unknown paths', () => {
  it.each(['/projects/nope', '/projects/binge-plus', '/work/nope', '/work/astro/nope', '/work/vcare/gateway', '/file/nope', '/file/astro'])('%s is a 404', async (path) => {
    await renderApp(path, async () => screen.findByRole('heading', { level: 1, name: 'Off the line.' }, LAZY))
    expect(document.title).toMatch(/^Page not found/)
  })
})

describe('a case file: the frame', () => {
  it('puts "Back to my journey" (and, in a company case file, the company file) in the top bar, not above the folder', async () => {
    await renderApp({ pathname: '/work/astro/gateway', state: { lineSearch: '?show=career' } }, async () => screen.findByRole('heading', { level: 1, name: /API gateway/ }, LAZY))
    const banner = screen.getByRole('banner')
    const back = within(banner).getByRole('navigation', { name: 'Back' })
    expect(within(back).getAllByRole('link').map((a) => a.getAttribute('aria-label'))).toEqual(['Back to my journey', 'Back to the Astroraaga AI file'])
    expect(within(banner).getByRole('link', { name: 'Satyam Kumar Jha — home' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).queryByRole('navigation', { name: 'Back' })).not.toBeInTheDocument()
  })

  it('locks the page scroll while a case file is open, and gives it back on leaving', async () => {
    const user = userEvent.setup()
    const html = document.documentElement
    await renderApp('/projects/socra', async () => screen.findByRole('heading', { level: 1, name: /Socra/ }, LAZY))
    expect(html).toHaveClass('casefile-open')
    await user.click(backToLine())
    await screen.findByRole('list', { name: 'My journey, newest first' })
    expect(html).not.toHaveClass('casefile-open')
  })

  it('does not lock the page on a 404', async () => {
    await renderApp('/file/nope', async () => screen.findByRole('heading', { level: 1, name: 'Off the line.' }, LAZY))
    expect(document.documentElement).not.toHaveClass('casefile-open')
  })

  it("starts each sheet at the top of its scrolling content", async () => {
    renderFile('/projects/socra?sheet=stack')
    const region = screen.getByRole('region', { name: 'Sheet content' })
    region.scrollTop = 400
    await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
    expect(selected()).toHaveTextContent('Brief')
    expect(region.scrollTop).toBe(0)
    region.scrollTop = 250
    await userEvent.click(tab(/Cover/))
    expect(region.scrollTop).toBe(0)
  })
})

describe('a case file: the page flip', () => {
  const host = () => document.querySelector('[data-flip-host]') as HTMLElement
  const turns = (calls: ReturnType<typeof animations>['calls']) =>
    calls.filter((c) => (c.el as HTMLElement).classList.contains('flip-leaf')).map((c) => c.keyframes.map((k) => String(k.transform).replace(/^perspective\(\d+px\) /, '')))
  const settle = () => act(async () => {})

  it('next: the old sheet turns over the left binding (0 → -180deg) onto the new one, already in place', async () => {
    const anim = animations()
    try {
      renderFile('/projects/socra')
      await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
      // The URL and the real sheet change when the flip starts.
      expect(location.search).toBe('?sheet=stack')
      expect(within(panel()).getByRole('columnheader', { name: 'TECHNOLOGY' })).toBeInTheDocument()
      await settle()
      expect(turns(anim.calls)).toEqual([['rotateY(0deg)', 'rotateY(-180deg)']])
      expect(anim.calls.find((c) => (c.el as HTMLElement).classList.contains('flip-leaf'))!.options).toMatchObject({ duration: 450, easing: 'ease-in-out' })
      // The turning copy is the cover, hidden from assistive tech and the pointer.
      const leaf = host().querySelector('.flip-leaf')!
      expect(leaf).toHaveTextContent('ACTIVE INVESTIGATION')
      expect(host()).toHaveAttribute('aria-hidden', 'true')
      expect(leaf.querySelector('[id]')).toBeNull()
      await act(async () => anim.finishAll())
      expect(host().children).toHaveLength(0)
    } finally {
      anim.restore()
    }
  })

  it('previous: the new sheet turns back in from the left (-180 → 0deg) over the old one', async () => {
    const anim = animations()
    try {
      renderFile('/projects/socra?sheet=brief')
      await userEvent.click(screen.getByRole('button', { name: 'Previous sheet' }))
      await settle()
      expect(location.search).toBe('?sheet=stack')
      expect(turns(anim.calls)).toEqual([['rotateY(-180deg)', 'rotateY(0deg)']])
      const [old, , incoming] = host().children
      expect(old).toHaveTextContent('THE PROBLEM') // the brief, still showing underneath
      expect(incoming).toHaveTextContent('TECHNOLOGY') // the stack, turning in
    } finally {
      anim.restore()
    }
  })

  it('a jump over several sheets with a tab is one flip, in its direction', async () => {
    const anim = animations()
    try {
      renderFile('/projects/socra')
      await userEvent.click(tab(/Evidence/))
      await settle()
      expect(turns(anim.calls)).toEqual([['rotateY(0deg)', 'rotateY(-180deg)']])
      await act(async () => anim.finishAll())
      await userEvent.click(tab(/Cover/))
      await settle()
      expect(turns(anim.calls).slice(1)).toEqual([['rotateY(-180deg)', 'rotateY(0deg)']])
    } finally {
      anim.restore()
    }
  })

  it('a click mid-flip hurries the running flip to its end, then turns the next page', async () => {
    const anim = animations()
    try {
      renderFile('/projects/socra')
      await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
      await settle()
      const first = anim.calls.filter((c) => c.el.closest('[data-flip-host]'))
      await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
      await settle()
      expect(location.search).toBe('?sheet=brief')
      for (const c of first) expect(c.anim.updatePlaybackRate).toHaveBeenCalledWith(5)
      // The second flip waits for the first…
      expect(turns(anim.calls)).toHaveLength(1)
      await act(async () => first.forEach((c) => c.finish()))
      // …then turns the stack over onto the brief.
      expect(turns(anim.calls)).toHaveLength(2)
      expect(host().querySelector('.flip-leaf')).toHaveTextContent('TECHNOLOGY')
    } finally {
      anim.restore()
    }
  })

  it('asking for less motion: a 150ms crossfade, no turning', async () => {
    const anim = animations()
    const original = window.matchMedia
    window.matchMedia = vi.fn((q: string) => ({ ...original(q), matches: q.includes('reduce') })) as typeof window.matchMedia
    try {
      renderFile('/projects/socra')
      await userEvent.click(screen.getByRole('button', { name: 'Next sheet' }))
      await settle()
      expect(anim.calls).toHaveLength(1)
      expect(anim.calls[0].keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }])
      expect(anim.calls[0].options).toMatchObject({ duration: 150 })
      expect(anim.calls.some((c) => c.keyframes.some((k) => String(k.transform ?? '').includes('rotateY')))).toBe(false)
    } finally {
      window.matchMedia = original
      anim.restore()
    }
  })
})

