import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { ProjectView } from './ProjectView'
import { summaryOf } from '../../../content/derive'
import projectsJson from '../../../content/projects.json'
import { srcSetOf } from '../../../content/images'
import type { Project } from '../../../content/schema'

const real = projectsJson as unknown as Project[]

// Only the fields every project has to have.
const minimal: Project = {
  tier: 'learning',
  caseStatus: 'learning',
  id: 'min',
  slug: 'minimal',
  title: 'Minimal Project',
  description: 'A plain description of the project.',
  techStack: ['React', 'Node.js'],
  tags: ['Web'],
  imageUrl: '/project_images/min.png',
  githubUrl: 'https://github.com/o/minimal',
}

const full: Project = {
  ...minimal,
  id: 'full',
  slug: 'full',
  title: 'Full Project',
  summary: 'The one-line pitch.',
  imageAlt: 'The home screen',
  demoUrl: 'https://demo.example.dev',
  status: 'live',
  projectType: 'personal',
  role: 'Developer',
  periodLabel: 'Mar – May 2025',
  teamSize: 1,
  problem: 'People could not find films.',
  approach: 'A content-based recommender.\n\n- tokenise\n- vectorise',
  architectureImage: { src: '/project_images/arch.png', alt: 'Architecture diagram', caption: 'Data flow' },
  highlights: ['Fast search', 'Offline mode'],
  stackDetails: [{ name: 'React', purpose: 'UI' }],
  metrics: [{ value: 'R² 0.91', label: 'CatBoost', context: 'Held-out set' }, { value: '5k', label: 'rows' }],
  challenges: 'Cold starts.',
  learnings: 'Cache early.',
  screenshots: [{ src: '/project_images/s1.png', alt: 'Search screen', caption: 'Search' }, { src: '/project_images/s2.png', alt: 'Detail screen' }],
}

const renderView = (project: Project, props: Partial<React.ComponentProps<typeof ProjectView>> = {}) =>
  render(
    <MemoryRouter>
      <ProjectView project={project} {...props} />
    </MemoryRouter>,
  )

const h2s = () => screen.queryAllByRole('heading', { level: 2 }).map((h) => h.textContent)

// Nothing that looks like a rendering accident.
const expectClean = (container: HTMLElement) => {
  expect(container.textContent).not.toMatch(/undefined|null|NaN|\[object/)
  for (const el of container.querySelectorAll('ul, ol, dl, table, tbody, figure, section')) {
    expect(el.textContent?.trim() || el.querySelector('img'), `empty <${el.tagName.toLowerCase()}>`).toBeTruthy()
  }
  for (const section of container.querySelectorAll('section[aria-labelledby]')) {
    const heading = section.querySelector('h2')
    expect(heading).not.toBeNull()
    const body = section.textContent?.replace(heading?.textContent ?? '', '').trim().length ?? 0
    expect(body + section.querySelectorAll('img').length, `section ${section.id} has only a heading`).toBeGreaterThan(0)
  }
}

describe('ProjectView with every field', () => {
  it('shows every section, in reading order', () => {
    renderView(full)
    expect(h2s()).toEqual(['Results', 'Overview', 'The problem', 'Approach & architecture', 'Key features', 'Tech stack', 'Challenges & learnings', 'Screenshots', 'On this page'])
  })

  it('shows the hero: h1, the summary, status, period, both buttons and the cover with its alt text', () => {
    renderView(full)
    expect(screen.getByRole('heading', { level: 1, name: 'Full Project' })).toBeInTheDocument()
    expect(screen.getByText('The one-line pitch.')).toBeInTheDocument()
    expect(screen.getAllByText('Live').length).toBeGreaterThan(0) // the badge, and the facts box
    expect(screen.getAllByText('Mar – May 2025').length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/o/minimal')
    expect(screen.getByRole('link', { name: /Live demo/ })).toHaveAttribute('href', 'https://demo.example.dev')
    const cover = screen.getByRole('img', { name: 'The home screen' })
    expect(cover).toHaveAttribute('src', '/project_images/min.png')
    expect(cover).not.toHaveAttribute('srcset') // an upload comes in one size
    expect(cover).toHaveAttribute('loading', 'eager')
    expect(cover).toHaveAttribute('fetchpriority', 'high')
  })

  it('shows the facts box with Solo for a team of one', () => {
    renderView(full)
    const glance = screen.getByRole('region', { name: 'At a glance' })
    for (const label of ['Role', 'Period', 'Team', 'Status', 'Type', 'Stack']) expect(within(glance).getByText(label)).toBeInTheDocument()
    expect(within(glance).getByText('Solo')).toBeInTheDocument()
    expect(within(glance).getByText('Personal project')).toBeInTheDocument()
  })

  it('renders the text fields with bullets, and the tables and tiles', () => {
    const { container } = renderView(full)
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(expect.arrayContaining(['tokenise', 'vectorise', 'Fast search']))
    expect(screen.getByRole('columnheader', { name: 'Technology' })).toBeInTheDocument()
    expect(screen.getByText('R² 0.91')).toBeInTheDocument()
    expect(screen.getByText('Held-out set')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Challenges' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'What I learned' })).toBeInTheDocument()
    expectClean(container)
  })

  it('lists the same sections in "On this page" as it renders, without the facts box', () => {
    renderView(full)
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    const entries = within(toc).getAllByRole('link').map((a) => [a.textContent, a.getAttribute('href')])
    const sections = [...document.querySelectorAll('article section[aria-labelledby]')].filter((s) => s.id !== 'at-a-glance')
    expect(entries).toEqual(sections.map((s) => [s.querySelector('h2')?.textContent, `#${s.id}`]))
    expect(entries.length).toBe(8)
  })

  it('opens a screenshot in the lightbox and closes it with Escape', async () => {
    const user = userEvent.setup()
    renderView(full)
    await user.click(screen.getByRole('button', { name: 'Enlarge: Detail screen' }))
    const dialog = screen.getByRole('dialog', { name: 'Image 2 of 2' })
    expect(within(dialog).getByRole('img', { name: 'Detail screen' })).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('ProjectView with only the required fields', () => {
  it('shows the hero, the stack chips and the overview, and nothing else', () => {
    const { container } = renderView(minimal)
    expect(screen.getByRole('heading', { level: 1, name: 'Minimal Project' })).toBeInTheDocument()
    expect(h2s()).toEqual(['Overview'])
    expect(screen.getByText('A plain description of the project.', { selector: 'section p' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Tech stack' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'At a glance' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'On this page' })).not.toBeInTheDocument() // one entry is not worth a list
    expectClean(container)
  })

  it('uses the description, cut to 160 characters, as the pitch when there is no summary', () => {
    renderView({ ...minimal, description: 'word '.repeat(80) })
    const pitch = document.querySelector('header p.text-lg') as HTMLElement
    expect(pitch.textContent).toBe(summaryOf({ description: 'word '.repeat(80) }))
    expect(pitch.textContent?.length).toBeLessThanOrEqual(160)
  })

  it('has no status badge, period, demo button or prev/next', () => {
    renderView({ ...minimal, demoUrl: null })
    expect(screen.queryByText(/^(Live|Completed|In progress|Archived)$/)).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Live demo/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'More projects' })).not.toBeInTheDocument()
  })

  it('treats blank strings and empty lists like missing fields', () => {
    const { container } = renderView({
      ...minimal,
      problem: '  ', approach: '', challenges: ' ', learnings: '', role: ' ', periodLabel: '',
      highlights: [], stackDetails: [], metrics: [], screenshots: [],
    })
    expect(h2s()).toEqual(['Overview'])
    expect(screen.queryByRole('region', { name: 'At a glance' })).not.toBeInTheDocument()
    expectClean(container)
  })

  it('every real project in the content renders cleanly, with only the links it has', () => {
    for (const project of real) {
      const { container, unmount } = renderView(project)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(project.title)
      expect(h2s()).toContain('Overview')
      expect(screen.getByRole('list', { name: 'Tech stack' })).toBeInTheDocument()
      const header = within(container.querySelector('header') as HTMLElement)
      for (const [name, url] of [[/GitHub/, project.githubUrl], [/Live demo/, project.demoUrl]] as const) {
        if (url) expect(header.getByRole('link', { name })).toHaveAttribute('href', url)
        else expect(header.queryByRole('link', { name })).not.toBeInTheDocument()
      }
      const cover = header.getByRole('img', { name: project.imageAlt ?? project.title })
      expect(cover).toHaveAttribute('src', project.imageUrl)
      expect(cover).toHaveAttribute('srcset', srcSetOf(project.imageUrl))
      expect(document.querySelector('header p.text-lg')?.textContent).toBe(summaryOf(project))
      expectClean(container)
      unmount()
    }
  })
})

describe('ProjectView parts', () => {
  it('hides the demo button when there is no demo or the project is archived', () => {
    const { rerender } = renderView({ ...minimal, demoUrl: 'https://d.dev' })
    expect(screen.getByRole('link', { name: /Live demo/ })).toBeInTheDocument()
    rerender(<MemoryRouter><ProjectView project={{ ...minimal, demoUrl: 'https://d.dev', status: 'archived' }} /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: /Live demo/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0)
  })

  it('shows only the facts that are set, and falls back to chips under the hero when none are', () => {
    renderView({ ...minimal, role: 'Lead' })
    const glance = screen.getByRole('region', { name: 'At a glance' })
    expect(within(glance).getByText('Role')).toBeInTheDocument()
    for (const label of ['Period', 'Team', 'Status', 'Type']) expect(within(glance).queryByText(label)).not.toBeInTheDocument()
    expect(within(glance).getByText('Stack')).toBeInTheDocument()
  })

  it('writes a team of several as a count', () => {
    renderView({ ...minimal, teamSize: 4 })
    expect(screen.getByText('4 people')).toBeInTheDocument()
  })

  it('shows eight stack chips and expands the rest', async () => {
    const user = userEvent.setup()
    renderView({ ...minimal, techStack: Array.from({ length: 11 }, (_, i) => `Tech ${i + 1}`) })
    const list = screen.getByRole('list', { name: 'Tech stack' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(9) // 8 chips + the button
    await user.click(screen.getByRole('button', { name: '+3 more' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(12)
    await user.click(screen.getByRole('button', { name: 'Show fewer' }))
    expect(within(list).getAllByRole('listitem')).toHaveLength(9)
  })

  it('shows the architecture figure on its own, and a section with only one of challenges / learnings', () => {
    const { container } = renderView({ ...minimal, architectureImage: { src: '/a.png', alt: 'Diagram' }, learnings: 'Plenty.' })
    expect(h2s()).toEqual(['Overview', 'Approach & architecture', 'Challenges & learnings', 'On this page'])
    expect(screen.getByRole('img', { name: 'Diagram' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Challenges' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'What I learned' })).toBeInTheDocument()
    expectClean(container)
  })

  it('links to the previous and next project, and hides the side that does not exist', () => {
    const prev = { ...minimal, id: 'p', slug: 'before', title: 'Before' }
    const next = { ...minimal, id: 'n', slug: 'after', title: 'After' }
    const { rerender } = renderView(minimal, { prev, next })
    const pager = screen.getByRole('navigation', { name: 'More projects' })
    expect(within(pager).getByRole('link', { name: /Before/ })).toHaveAttribute('href', '/projects/before')
    expect(within(pager).getByRole('link', { name: /After/ })).toHaveAttribute('href', '/projects/after')
    rerender(<MemoryRouter><ProjectView project={minimal} prev={null} next={next} /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: /Before/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /After/ })).toBeInTheDocument()
    rerender(<MemoryRouter><ProjectView project={minimal} prev={prev} next={null} /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: /After/ })).not.toBeInTheDocument()
  })

  it('links back to the list of projects', () => {
    renderView(minimal)
    expect(screen.getByRole('link', { name: /All projects/ })).toHaveAttribute('href', '/#projects')
  })

  it('does not render a README section until one is passed in, then lists it', () => {
    const { rerender } = renderView(full)
    expect(screen.queryByText('From the repository')).not.toBeInTheDocument()
    rerender(
      <MemoryRouter>
        <ProjectView project={full} readme={<section id="readme" aria-label="From the repository"><h2>From the repository</h2><p>README</p></section>} />
      </MemoryRouter>,
    )
    const toc = screen.getByRole('navigation', { name: 'On this page' })
    expect(within(toc).getByRole('link', { name: 'From the repository' })).toHaveAttribute('href', '#readme')
    expect(document.querySelectorAll('#readme')).toHaveLength(1)
  })

  it('preview mode has no links away, no zoom, no side list and no pager', () => {
    renderView(full, { mode: 'preview', prev: minimal, next: minimal })
    expect(screen.queryByRole('link', { name: /All projects/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'On this page' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'More projects' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Enlarge/ })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Search screen' })).toBeInTheDocument()
  })

  it('shows text safely: markup in a field stays text', () => {
    const { container } = renderView({ ...minimal, title: '<b>Bold</b>', problem: '<img src=x onerror=alert(1)>' })
    expect(container.querySelector('b, img[src="x"]')).toBeNull()
  })
})
