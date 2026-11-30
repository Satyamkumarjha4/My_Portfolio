import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PublishContext } from '../publish/context'
import AchievementModal from './AchievementModal'
import achievements from '../../content/achievements.json'
import type { Achievement } from '../types'

vi.mock('../api', () => ({
  adminApi: { post: vi.fn(), get: vi.fn() },
  uploadImage: vi.fn(),
  AdminApiError: class extends Error {},
  readFileAsBase64: vi.fn(),
}))

const publish = vi.fn<(input: { name: string; action: string; item?: Record<string, unknown> }) => Promise<boolean>>()
const real = achievements as Achievement[]

const renderModal = (existing?: Achievement) =>
  render(
    <PublishContext.Provider value={publish as never}>
      <AchievementModal onClose={() => undefined} existingAchievement={existing} />
    </PublishContext.Provider>
  )

beforeEach(() => {
  publish.mockReset()
  publish.mockResolvedValue(true)
})

describe('AchievementModal', () => {
  it('lists the four categories and defaults a new achievement to "other"', () => {
    renderModal()
    const select = screen.getByLabelText(/Category/)
    expect(select).toHaveValue('other')
    expect([...select.querySelectorAll('option')].map((o) => o.value)).toEqual(['certification', 'hackathon', 'award', 'other'])
  })

  it('publishes a new achievement with category, issuer and credential', async () => {
    const user = userEvent.setup()
    renderModal()
    await user.type(screen.getByLabelText(/Achievement Title/), 'Cert')
    await user.type(screen.getByLabelText(/Achievement Date/), '2025-05-17')
    await user.type(screen.getByLabelText(/Overview/), 'Did a thing')
    await user.selectOptions(screen.getByLabelText(/Category/), 'certification')
    await user.type(screen.getByLabelText(/Issuer/), 'NPTEL')
    await user.type(screen.getByLabelText(/Credential URL/), 'https://drive.google.com/file/d/x/view')
    await user.click(screen.getByRole('button', { name: /Create/ }))
    const { item } = publish.mock.calls[0][0]
    expect(item).toMatchObject({ title: 'Cert', category: 'certification', issuer: 'NPTEL', credentialUrl: 'https://drive.google.com/file/d/x/view', overview: 'Did a thing' })
    expect(item).not.toHaveProperty('certificate')
    expect(item?.featured).toBeUndefined()
  })

  it('publishes an untouched existing achievement as the record that is stored', async () => {
    const user = userEvent.setup()
    for (const a of [real[0], real[6]]) {
      publish.mockClear()
      const { unmount } = renderModal(a)
      await user.click(screen.getByRole('button', { name: /Update/ }))
      const { item } = publish.mock.calls[0][0]
      const { id, ...rest } = a
      // blank optional values ('' / undefined) are dropped by the server, so compare what survives
      const sent = Object.fromEntries(Object.entries(item ?? {}).filter(([, v]) => v !== '' && v !== undefined))
      expect(sent).toEqual({ id, ...rest })
      unmount()
    }
  })

  it('accepts a /path credential (a file in public/) as well as a URL', async () => {
    const user = userEvent.setup()
    renderModal()
    await user.type(screen.getByLabelText(/Achievement Title/), 'Cert')
    await user.type(screen.getByLabelText(/Achievement Date/), '2025-05-17')
    await user.type(screen.getByLabelText(/Overview/), 'x')
    await user.type(screen.getByLabelText(/Credential URL/), '/certs/a.pdf')
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish.mock.calls[0][0].item?.credentialUrl).toBe('/certs/a.pdf')
  })

  it('rejects a malformed credential URL', async () => {
    const user = userEvent.setup()
    renderModal()
    await user.type(screen.getByLabelText(/Achievement Title/), 'Cert')
    await user.type(screen.getByLabelText(/Achievement Date/), '2025-05-17')
    await user.type(screen.getByLabelText(/Overview/), 'x')
    await user.type(screen.getByLabelText(/Credential URL/), 'not a url')
    await user.click(screen.getByRole('button', { name: /Create/ }))
    expect(publish).not.toHaveBeenCalled()
    expect(screen.getByText('Please enter a valid credential URL')).toBeInTheDocument()
  })
})
