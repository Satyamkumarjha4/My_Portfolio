// Opening a record in its admin form and saving it untouched must leave its content file
// exactly as it was, including the fields the form cannot edit yet.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import type { ComponentType, ReactElement } from 'react'
import { PublishContext } from '../publish/context'
import AchievementModal from './AchievementModal'
import ProjectModal from './ProjectModal'
import TechStackModal from './TechStackModal'
import TimelineModal from './TimelineModal'
import { applyChange, serialize, type Item } from '../../../admin-server/content-store'
import achievementsRaw from '../../content/achievements.json?raw'
import projectsRaw from '../../content/projects.json?raw'
import techStacksRaw from '../../content/techStacks.json?raw'
import timelineRaw from '../../content/timeline.json?raw'

vi.mock('../api', () => ({
  adminApi: { post: vi.fn(), get: vi.fn() },
  uploadImage: vi.fn(),
  AdminApiError: class extends Error {},
  readFileAsBase64: vi.fn(),
}))

const publish = vi.fn<(input: { name: string; action: string; item?: Record<string, unknown> }) => Promise<boolean>>()

beforeEach(() => {
  publish.mockReset()
  publish.mockResolvedValue(true)
})

const close = () => undefined
const modal = <P,>(Component: ComponentType<P>, props: object): ReactElement => <Component {...(props as P & object)} />

const cases = [
  ['projects', projectsRaw, (r: never) => modal(ProjectModal, { onClose: close, existingProject: r })],
  ['timeline', timelineRaw, (r: never) => modal(TimelineModal, { onClose: close, existingItem: r })],
  ['achievements', achievementsRaw, (r: never) => modal(AchievementModal, { onClose: close, existingAchievement: r })],
  ['techStacks', techStacksRaw, (r: never) => modal(TechStackModal, { onClose: close, existingTechStack: r })],
] as const

describe('admin forms: untouched save', () => {
  it.each(cases)('%s.json stays byte for byte the same after saving every record', async (name, raw, element) => {
    let items = JSON.parse(raw) as Item[]
    for (const record of JSON.parse(raw) as Item[]) {
      publish.mockClear()
      const view = render(<PublishContext.Provider value={publish as never}>{element(record as never)}</PublishContext.Provider>)
      fireEvent.submit(view.baseElement.querySelector('form') as HTMLFormElement)
      await waitFor(() => expect(publish, String(record.id)).toHaveBeenCalledTimes(1))
      const sent = JSON.parse(JSON.stringify(publish.mock.calls[0][0].item)) // as the request carries it
      items = applyChange(name, items, { action: 'update', item: sent }).next
      view.unmount()
      cleanup()
    }
    expect(serialize(items)).toBe(raw)
  }, 30_000)
})
