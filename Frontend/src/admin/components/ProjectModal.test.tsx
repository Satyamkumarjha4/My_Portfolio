import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PublishContext } from '../publish/context'
import ProjectModal from './ProjectModal'
import projects from '../../content/projects.json'
import type { Project } from '../types'

vi.mock('../api', () => ({
  adminApi: { post: vi.fn(), get: vi.fn() },
  uploadImage: vi.fn(),
  AdminApiError: class extends Error {},
  readFileAsBase64: vi.fn(),
}))

const publish = vi.fn<(input: { name: string; action: string; item?: Record<string, unknown> }) => Promise<boolean>>()
const onClose = vi.fn()
const real = projects as Project[]

const renderModal = (props: Partial<React.ComponentProps<typeof ProjectModal>> = {}) =>
  render(
    <PublishContext.Provider value={publish as never}>
      <ProjectModal onClose={onClose} {...props} />
    </PublishContext.Provider>
  )

beforeEach(() => {
  publish.mockReset()
  publish.mockResolvedValue(true)
  onClose.mockReset()
})

const fillRequired = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText(/Project Title/), 'Movie Buddy – Engine')
  await user.type(screen.getByLabelText(/Description \*/), 'A description')
  await user.type(screen.getByLabelText(/Cover image \*/), '/project_images/a.png')
  await user.type(screen.getByLabelText(/GitHub URL/), 'https://github.com/o/r')
}

describe('ProjectModal: tabs', () => {
  it('has Card, Case study, Media and README tabs, opening on Card', async () => {
    const user = userEvent.setup()
    renderModal()
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((t) => t.textContent)).toEqual(['Card', 'Case study', 'Media', 'README', 'Preview'])
    expect(screen.getByRole('tab', { name: 'Card' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByLabelText(/Project Title/)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    expect(screen.getByLabelText('Your role')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Project Title/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Media' }))
    expect(screen.getByRole('button', { name: 'Add screenshot' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'README' }))
    expect(screen.getByRole('radio', { name: /Auto/ })).toBeChecked()
  })

  it('keeps what you typed when you switch tabs', async () => {
    const user = userEvent.setup()
    renderModal()
    await user.type(screen.getByLabelText(/Project Title/), 'Keep me')
    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    await user.type(screen.getByLabelText('Your role'), 'Dev')
    await user.click(screen.getByRole('tab', { name: 'Card' }))
    expect(screen.getByLabelText(/Project Title/)).toHaveValue('Keep me')
    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    expect(screen.getByLabelText('Your role')).toHaveValue('Dev')
  })
})

describe('ProjectModal: slug', () => {
  it('follows the title while creating, until you edit it', async () => {
    const user = userEvent.setup()
    renderModal({ takenSlugs: ['movie-buddy'] })
    await user.type(screen.getByLabelText(/Project Title/), 'Movie Buddy')
    expect(screen.getByLabelText(/Slug/)).toHaveValue('movie-buddy-2')
    await user.clear(screen.getByLabelText(/Slug/))
    await user.type(screen.getByLabelText(/Slug/), 'mine')
    await user.type(screen.getByLabelText(/Project Title/), ' Engine')
    expect(screen.getByLabelText(/Slug/)).toHaveValue('mine')
  })

  it('is read-only for an existing project until you unlock it', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[0] })
    const slug = screen.getByLabelText(/Slug/)
    expect(slug).toHaveValue('binge-plus')
    expect(slug).toHaveAttribute('readonly')
    await user.type(screen.getByLabelText(/Project Title/), ' X') // title edits never rewrite an existing slug
    expect(slug).toHaveValue('binge-plus')

    await user.click(screen.getByRole('button', { name: /Unlock/ }))
    expect(slug).not.toHaveAttribute('readonly')
    expect(screen.getByText(/old URL will 404/)).toBeInTheDocument()
  })

  it('refuses a slug another project already uses, on the Card tab', async () => {
    const user = userEvent.setup()
    renderModal({ takenSlugs: ['taken'] })
    await fillRequired(user)
    await user.clear(screen.getByLabelText(/Slug/))
    await user.type(screen.getByLabelText(/Slug/), 'taken')
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish).not.toHaveBeenCalled()
    expect(screen.getByText('Another project already uses "taken"')).toBeInTheDocument()
  })
})

describe('ProjectModal: saving', () => {
  it('publishes a new project with its slug and no blank optional values', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish).toHaveBeenCalledTimes(1)
    const call = publish.mock.calls[0][0]
    expect(call).toMatchObject({ name: 'projects', action: 'create' })
    expect(call.item).toMatchObject({ slug: 'movie-buddy-engine', title: 'Movie Buddy – Engine', githubUrl: 'https://github.com/o/r', sortOrder: 1 })
    expect(onClose).toHaveBeenCalled()
  })

  it('publishes an untouched existing project as exactly the record that is stored', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('button', { name: /Update/ }))
    const { item } = publish.mock.calls[0][0]
    const { id, ...rest } = real[1]
    expect(item).toMatchObject({ id, ...JSON.parse(JSON.stringify(rest)) })
  })

  it('jumps to the tab that has the first error', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('radio', { name: /Custom repository/ }))
    await user.click(screen.getByRole('tab', { name: 'Card' }))
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish).not.toHaveBeenCalled()
    expect(screen.getByRole('tab', { name: /README/ })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tab', { name: /README.*has errors/ })).toBeInTheDocument()
    expect(within(screen.getByRole('tabpanel')).getByRole('alert')).toHaveTextContent(/owner\/repo/)
  })

  it('saves the README choice: off -> readme false', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('radio', { name: /Off/ }))
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish.mock.calls[0][0].item?.readme).toBe(false)
  })

  it('stays open and shows the error when publishing throws', async () => {
    const user = userEvent.setup()
    publish.mockRejectedValue(new Error('git is angry'))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(await screen.findByText('git is angry')).toBeInTheDocument()
    expect(onClose).not.toHaveBeenCalled()
  })

  it('edits case-study rows: features and metrics reach the payload', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    await user.click(screen.getByRole('button', { name: 'Add feature' }))
    await user.type(screen.getByLabelText('Feature 1'), 'Fast search')
    await user.click(screen.getByRole('button', { name: 'Add metric' }))
    await user.type(screen.getByLabelText('Metric 1 value'), '91%')
    await user.type(screen.getByLabelText('Metric 1 label'), 'R²')
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish.mock.calls[0][0].item).toMatchObject({ highlights: ['Fast search'], metrics: [{ value: '91%', label: 'R²', context: '' }] })
  })
})

describe('ProjectModal: Preview tab', () => {
  it('shows the public project page for the form as it is now, before anything is saved', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.type(screen.getByLabelText(/Summary/), 'My own pitch.')
    await user.click(screen.getByRole('tab', { name: 'Preview' }))
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByRole('heading', { level: 1, name: 'Movie Buddy – Engine' })).toBeInTheDocument()
    expect(within(panel).getByText('My own pitch.')).toBeInTheDocument()
    expect(within(panel).getByRole('heading', { level: 2, name: 'Overview' })).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: /GitHub/ })).toHaveAttribute('href', 'https://github.com/o/r')
    expect(publish).not.toHaveBeenCalled()
  })

  it('follows what you type in the other tabs, and shows sections only once they have content', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(within(screen.getByRole('tabpanel')).queryByRole('heading', { name: 'The problem' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    await user.type(screen.getByLabelText('The problem'), 'People could not find films.')
    await user.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(within(screen.getByRole('tabpanel')).getByRole('heading', { level: 2, name: 'The problem' })).toBeInTheDocument()
    expect(within(screen.getByRole('tabpanel')).getByText('People could not find films.')).toBeInTheDocument()
  })

  it('previews an existing project and is a view only: no links away, nothing to click through', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[3] })
    await user.click(screen.getByRole('tab', { name: 'Preview' }))
    const panel = screen.getByRole('tabpanel')
    expect(within(panel).getByRole('heading', { level: 1 })).toHaveTextContent(real[3].title)
    expect(within(panel).queryByRole('link', { name: /All projects/ })).not.toBeInTheDocument()
    expect(within(panel).queryByRole('navigation', { name: 'More projects' })).not.toBeInTheDocument()
  })

  it('ignores an invalid team size instead of showing NaN', async () => {
    const user = userEvent.setup()
    renderModal()
    await fillRequired(user)
    await user.click(screen.getByRole('tab', { name: 'Case study' }))
    await user.type(screen.getByLabelText('Team size'), '0')
    await user.click(screen.getByRole('tab', { name: 'Preview' }))
    expect(screen.getByRole('tabpanel').textContent).not.toMatch(/NaN|undefined|null/)
  })
})

describe('ProjectModal: README tab', () => {
  it('shows what the cached README says for the project, and how to refresh it', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[3] }) // movie-buddy: a cached README
    await user.click(screen.getByRole('tab', { name: 'README' }))
    const status = await screen.findByText(/Cached: ok · Satyamkumarjha4\/Movie_Recomendation_System/)
    expect(status.closest('[data-testid="readme-cache-status"]')).toHaveAttribute('role', 'status')
    expect(screen.getByText(/npm run readmes/)).toBeInTheDocument()
    expect(screen.getByText(/gh workflow run readmes.yml/)).toBeInTheDocument()
    expect(screen.getByText(/Pull before publishing/)).toBeInTheDocument()
  })

  it('shows why a project that is switched off has no README', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[0] }) // binge-plus: readme false
    await user.click(screen.getByRole('tab', { name: 'README' }))
    expect(await screen.findByText(/Skipped: README is switched off for this project\./)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Off/ })).toBeChecked()
  })

  it('says there is no cached copy for a project that is not saved yet', async () => {
    const user = userEvent.setup()
    renderModal()
    await user.click(screen.getByRole('tab', { name: 'README' }))
    expect(screen.getByText('No cached copy yet. Run "npm run readmes" to fetch it.')).toBeInTheDocument()
  })

  it('keeps the three choices: Auto, Custom repository (with path and ref), Off', async () => {
    const user = userEvent.setup()
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    expect(screen.getByRole('radio', { name: /Auto/ })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: /Custom repository/ }))
    expect(screen.getByLabelText(/Repository/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Folder/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Branch or tag/)).toBeInTheDocument()
  })
})

describe('ProjectModal: Refresh READMEs button', () => {
  const post = async () => (await import('../api')).adminApi.post as unknown as ReturnType<typeof vi.fn>

  it('starts the workflow through the dev server and links the run', async () => {
    const user = userEvent.setup()
    ;(await post()).mockResolvedValueOnce({ started: true, command: 'gh workflow run readmes.yml', runUrl: 'https://github.com/o/r/actions/runs/9', workflowUrl: 'https://github.com/o/r/actions/workflows/readmes.yml' })
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('button', { name: 'Refresh READMEs' }))
    expect(await screen.findByText(/Workflow started/)).toBeInTheDocument()
    expect((await post())).toHaveBeenLastCalledWith('/refresh-readmes')
    const link = screen.getByRole('link', { name: /View the run/ })
    expect(link).toHaveAttribute('href', 'https://github.com/o/r/actions/runs/9')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText(/pull before publishing again/)).toBeInTheDocument()
  })

  it('falls back to the workflow page when the run is not listed yet', async () => {
    const user = userEvent.setup()
    ;(await post()).mockResolvedValueOnce({ started: true, command: 'gh workflow run readmes.yml', runUrl: null, workflowUrl: 'https://github.com/o/r/actions/workflows/readmes.yml' })
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('button', { name: 'Refresh READMEs' }))
    expect(await screen.findByRole('link', { name: /Open the workflow/ })).toHaveAttribute('href', 'https://github.com/o/r/actions/workflows/readmes.yml')
  })

  it('shows the command to run by hand when gh cannot be used', async () => {
    const user = userEvent.setup()
    ;(await post()).mockResolvedValueOnce({ started: false, command: 'gh workflow run readmes.yml', reason: 'The GitHub CLI (gh) is not installed or not logged in. Run "gh auth login".' })
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('button', { name: 'Refresh READMEs' }))
    expect(await screen.findByText(/It was not started: The GitHub CLI/)).toBeInTheDocument()
    const box = screen.getByText(/It was not started/).closest('[role="status"]') as HTMLElement
    expect(within(box).getByText('gh workflow run readmes.yml')).toBeInTheDocument()
    expect(screen.queryByText(/Workflow started/)).not.toBeInTheDocument()
  })

  it('shows an error (for example that another publish is running) and can be pressed again', async () => {
    const user = userEvent.setup()
    ;(await post()).mockRejectedValueOnce(Object.assign(new Error('x'), { response: { data: { error: 'Another publish is already running' } } }))
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('button', { name: 'Refresh READMEs' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Another publish is already running')
    expect(screen.getByRole('button', { name: 'Refresh READMEs' })).toBeEnabled()
  })

  it('is disabled while it is starting, so a double click starts one workflow', async () => {
    const user = userEvent.setup()
    let finish: (v: unknown) => void = () => {}
    ;(await post()).mockImplementationOnce(() => new Promise((r) => (finish = r)))
    renderModal({ existingProject: real[1] })
    await user.click(screen.getByRole('tab', { name: 'README' }))
    await user.click(screen.getByRole('button', { name: 'Refresh READMEs' }))
    expect(screen.getByRole('button', { name: 'Starting…' })).toBeDisabled()
    finish({ started: true, command: 'c', runUrl: null, workflowUrl: null })
    expect(await screen.findByText(/Workflow started/)).toBeInTheDocument()
  })
})
