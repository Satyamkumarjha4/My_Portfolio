import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ProjectCard } from './ProjectCard'
import ProjectsSection from './ProjectsSection'
import { summaryOf } from '../../content/derive'
import { sortProjects } from '../../content/sort'
import projectsJson from '../../content/projects.json'
import type { Project } from '../../content/schema'

const real = projectsJson as unknown as Project[]
const project: Project = {
  id: 'p', slug: 'my-project', tier: 'learning', caseStatus: 'learning', title: 'My Project', description: 'A long description of the project. '.repeat(10),
  techStack: ['A'], tags: ['One', 'Two', 'Three', 'Four', 'Five', 'Six'],
  imageUrl: '/project_images/x.png', githubUrl: 'https://github.com/o/r', demoUrl: 'https://demo.dev',
}
const renderCard = (p: Project) =>
  render(<MemoryRouter><ProjectCard project={p} /></MemoryRouter>)

describe('ProjectCard', () => {
  it('offers both sizes of a project screenshot as its cover, and none for a single upload', () => {
    const sized = renderCard({ ...project, imageUrl: '/project_images/x/1.webp' }).container.querySelector('img')
    expect(sized).toHaveAttribute('srcset', '/project_images/x/1-800.webp 800w, /project_images/x/1.webp 1600w')
    expect(sized).toHaveAttribute('sizes')
    expect(renderCard(project).container.querySelector('img')).not.toHaveAttribute('srcset')
  })
  it('shows a 16:9 picture with its size, lazy loaded, that is decorative (the title is right beside it)', () => {
    const { container } = renderCard(project)
    const img = container.querySelector('img') as HTMLImageElement
    expect(img).toHaveAttribute('src', '/project_images/x.png')
    expect(img).toHaveAttribute('width', '640')
    expect(img).toHaveAttribute('height', '360')
    expect(img).toHaveAttribute('loading', 'lazy')
    expect(img).toHaveAttribute('alt', '')
    expect(img.className).toContain('aspect-video')
    expect(img.className).toContain('object-top')
  })

  it('shows the title as a link to the project page, and the summary clamped to two lines', () => {
    renderCard({ ...project, summary: 'The pitch.' })
    expect(screen.getByRole('heading', { level: 3, name: 'My Project' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'My Project' })).toHaveAttribute('href', '/projects/my-project')
    const pitch = screen.getByText('The pitch.')
    expect(pitch.className).toContain('line-clamp-2')
  })

  it('falls back to the description cut at 160 characters when there is no summary', () => {
    renderCard(project)
    const text = summaryOf(project)
    expect(text.length).toBeLessThanOrEqual(160)
    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('shows up to four tags and then +N', () => {
    renderCard(project)
    const tags = within(screen.getByRole('list', { name: 'Tags' })).getAllByRole('listitem').map((li) => li.textContent)
    expect(tags).toEqual(['One', 'Two', 'Three', 'Four', '+2'])
  })

  it('has no +N for four tags or fewer, and no tag list for none', () => {
    const { rerender } = renderCard({ ...project, tags: ['a', 'b', 'c', 'd'] })
    expect(screen.queryByText(/^\+\d/)).not.toBeInTheDocument()
    rerender(<MemoryRouter><ProjectCard project={{ ...project, tags: [] }} /></MemoryRouter>)
    expect(screen.queryByRole('list', { name: 'Tags' })).not.toBeInTheDocument()
  })

  it('opens the whole card through a stretched title link, with the GitHub and demo buttons above it, not inside another link', () => {
    const { container } = renderCard(project)
    expect(screen.getByRole('link', { name: 'My Project' }).className).toContain('after:absolute')
    expect(screen.getByRole('link', { name: 'My Project: source code on GitHub' })).toHaveAttribute('href', 'https://github.com/o/r')
    expect(screen.getByRole('link', { name: 'My Project: live demo' })).toHaveAttribute('href', 'https://demo.dev')
    for (const name of ['My Project: source code on GitHub', 'My Project: live demo']) {
      const a = screen.getByRole('link', { name })
      expect(a.className).toContain('relative')
      expect(a.className).toContain('z-10')
      expect(a).toHaveAttribute('target', '_blank')
      expect(a).toHaveAttribute('rel', expect.stringContaining('noopener'))
    }
    expect(container.querySelectorAll('a a')).toHaveLength(0)
    expect(screen.getAllByRole('link')).toHaveLength(3)
  })

  it('says "Case study" as a visual cue only (the title link is the one link to the page)', () => {
    renderCard(project)
    expect(screen.getByText('Case study')).toBeInTheDocument()
    expect(screen.getByText('Case study').closest('[aria-hidden="true"]')).not.toBeNull()
  })

  it('has no demo button without a demo URL, or for an archived project', () => {
    const { rerender } = renderCard({ ...project, demoUrl: null })
    expect(screen.queryByRole('link', { name: /live demo/ })).not.toBeInTheDocument()
    rerender(<MemoryRouter><ProjectCard project={{ ...project, status: 'archived' }} /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: /live demo/ })).not.toBeInTheDocument()
    expect(screen.getByText('Archived')).toBeInTheDocument()
  })

  it('shows a status badge only when a status is set', () => {
    const { rerender } = renderCard(project)
    expect(screen.queryByText(/^(Live|Completed|In progress|Archived)$/)).not.toBeInTheDocument()
    rerender(<MemoryRouter><ProjectCard project={{ ...project, status: 'live' }} /></MemoryRouter>)
    expect(screen.getByText('Live')).toBeInTheDocument()
  })

  it('has no tilt, glow or mouse-driven transforms: it is plain markup with no inline styles', () => {
    const { container } = renderCard(project)
    expect(container.querySelectorAll('[style]')).toHaveLength(0)
  })
})

describe('ProjectsSection', () => {
  it('shows every project, in the existing sort order', () => {
    render(<MemoryRouter><ProjectsSection /></MemoryRouter>)
    const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(titles).toEqual(sortProjects(real).map((p) => p.title))
    expect(titles).toHaveLength(real.length)
  })

  it('is the "projects" region, named Projects, with the existing subtitle', () => {
    render(<MemoryRouter><ProjectsSection /></MemoryRouter>)
    expect(screen.getByRole('region', { name: 'Projects' })).toHaveAttribute('id', 'projects')
    expect(screen.getByText('Projects I have built, each with a case study.')).toBeInTheDocument()
  })
})
