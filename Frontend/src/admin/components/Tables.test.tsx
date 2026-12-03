import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import projects from '../../content/projects.json'
import achievements from '../../content/achievements.json'

vi.mock('../api', () => ({
  adminApi: {
    get: async (path: string) => ({ items: path.includes('achievements') ? achievements : projects, baseHash: 'h' }),
    post: vi.fn(),
  },
  uploadImage: vi.fn(),
  AdminApiError: class extends Error {},
  readFileAsBase64: vi.fn(),
}))

import { PublishContext } from '../publish/context'
import ProjectsTable from './ProjectsTable'
import AchievementsTable from './AchievementsTable'

const wrap = (node: React.ReactNode) => <PublishContext.Provider value={(async () => true) as never}>{node}</PublishContext.Provider>

describe('ProjectsTable', () => {
  it('shows each project with its slug, status and README setting', async () => {
    render(wrap(<ProjectsTable />))
    expect(await screen.findByText('Binge+')).toBeInTheDocument()
    expect(screen.getAllByTestId('slug').map((el) => el.textContent)).toEqual(
      ['socra', 'med', 'dbllm', 'movie', 'food', 'lab', 'car', 'ttt', 'binge', 'contact'].map((s) => `/projects/${s}`),
    )
    expect(screen.getAllByTestId('status').map((el) => el.textContent)).toEqual(['in-progress', 'in-progress', ...Array(8).fill('completed')])
    expect(screen.getAllByTestId('readme').map((el) => el.textContent)).toEqual(['off', 'auto', 'auto', 'auto', 'auto', 'off', 'auto', 'off', 'off', 'off'])
    expect(screen.getAllByTestId('sort-order')).toHaveLength(10)
    expect(screen.queryByRole('columnheader', { name: 'Layout' })).not.toBeInTheDocument()
    for (const h of ['Title / slug', 'Status', 'README', 'Order']) expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument()
  })

  it('finds a project by its slug', async () => {
    const user = userEvent.setup()
    render(wrap(<ProjectsTable />))
    await screen.findByText('Binge+')
    await user.type(screen.getByPlaceholderText('Search projects...'), 'ttt')
    await waitFor(() => expect(screen.getAllByTestId('slug').map((el) => el.textContent)).toEqual(['/projects/ttt']))
  })

  it('opens the tabbed editor for the selected project', async () => {
    const user = userEvent.setup()
    render(wrap(<ProjectsTable />))
    await screen.findByText('Car price predictor')
    const row = screen.getByText('Car price predictor').closest('tr') as HTMLElement
    await user.click(within(row).getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Update/ }))
    expect(screen.getByRole('dialog', { name: 'Update Project' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Slug/)).toHaveValue('car')
  })
})

describe('AchievementsTable', () => {
  it('shows category and issuer, and counts credentials', async () => {
    render(wrap(<AchievementsTable />))
    expect(await screen.findByText('Web Development Training')).toBeInTheDocument()
    expect(screen.getAllByTestId('category').map((el) => el.textContent)).toEqual([...Array(9).fill('certification'), 'other', 'other'])
    expect(screen.getAllByTestId('issuer').map((el) => el.textContent)).toEqual([
      'Udemy · Krish Naik', 'Udemy · Krish Naik', 'Internshala', 'NPTEL', 'NPTEL', 'NPTEL', 'NPTEL', 'Internshala', 'Internshala', '—', '—',
    ])
    expect(screen.getAllByText('View Credential')).toHaveLength(9)
    expect(screen.getAllByText('No Credential')).toHaveLength(2)
    expect(screen.getByText('With Credential')).toBeInTheDocument()
  })
})
