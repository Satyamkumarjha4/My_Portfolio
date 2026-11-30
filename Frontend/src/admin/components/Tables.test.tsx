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
    expect(await screen.findByText('Binge+ – Movie & Web Series Explorer')).toBeInTheDocument()
    expect(screen.getAllByTestId('slug').map((el) => el.textContent)).toEqual([
      '/projects/binge-plus',
      '/projects/car-price-predictor',
      '/projects/contact-manager',
      '/projects/movie-buddy',
      '/projects/tic-tac-toe-ai',
    ])
    expect(screen.getAllByTestId('status').map((el) => el.textContent)).toEqual(['—', '—', '—', '—', '—'])
    expect(screen.getAllByTestId('readme').map((el) => el.textContent)).toEqual(['auto', 'auto', 'auto', 'auto', 'auto'])
    expect(screen.getAllByTestId('sort-order')).toHaveLength(5)
    expect(screen.queryByRole('columnheader', { name: 'Layout' })).not.toBeInTheDocument()
    for (const h of ['Title / slug', 'Status', 'README', 'Order']) expect(screen.getByRole('columnheader', { name: h })).toBeInTheDocument()
  })

  it('finds a project by its slug', async () => {
    const user = userEvent.setup()
    render(wrap(<ProjectsTable />))
    await screen.findByText('Binge+ – Movie & Web Series Explorer')
    await user.type(screen.getByPlaceholderText('Search projects...'), 'movie-buddy')
    await waitFor(() => expect(screen.getAllByTestId('slug').map((el) => el.textContent)).toEqual(['/projects/movie-buddy']))
  })

  it('opens the tabbed editor for the selected project', async () => {
    const user = userEvent.setup()
    render(wrap(<ProjectsTable />))
    await screen.findByText('Car Price Prediction Web App')
    const row = screen.getByText('Car Price Prediction Web App').closest('tr') as HTMLElement
    await user.click(within(row).getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: /Update/ }))
    expect(screen.getByRole('dialog', { name: 'Update Project' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Slug/)).toHaveValue('car-price-predictor')
  })
})

describe('AchievementsTable', () => {
  it('shows category and issuer, and counts credentials', async () => {
    render(wrap(<AchievementsTable />))
    expect(await screen.findByText('Web Development Training – Internshala')).toBeInTheDocument()
    expect(screen.getAllByTestId('category').map((el) => el.textContent)).toEqual([
      'certification', 'certification', 'certification', 'certification', 'certification', 'certification', 'award', 'certification', 'other', 'other',
    ])
    expect(screen.getAllByTestId('issuer').map((el) => el.textContent)).toEqual(['Internshala', 'NPTEL', 'NPTEL', 'NPTEL', 'NPTEL', 'Internshala', '—', 'Internshala', '—', 'CBSE'])
    expect(screen.getAllByText('View Credential')).toHaveLength(7)
    expect(screen.getAllByText('No Credential')).toHaveLength(3)
    expect(screen.getByText('With Credential')).toBeInTheDocument()
  })
})
