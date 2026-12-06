// @vitest-environment node
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { smallImageOf, srcSetOf } from './images'
import projectsJson from './projects.json'
import type { Project } from './schema'

const projects = projectsJson as unknown as Project[]
const publicDir = path.resolve(import.meta.dirname, '../../public')

describe('srcSetOf', () => {
  it('offers the 800 and 1600 px files of a project screenshot', () => {
    expect(srcSetOf('/project_images/car/1.webp')).toBe('/project_images/car/1-800.webp 800w, /project_images/car/1.webp 1600w')
  })

  it.each(['/project_images/placeholder.svg', '/project_images/upload.webp', '/project_images/car/1.png', '/project_images/car/1-800.webp', 'https://cdn.example/project_images/car/1.webp'])(
    'leaves %s alone',
    (src) => {
      expect(srcSetOf(src)).toBeUndefined()
    },
  )
})

describe('project screenshots', () => {
  const images = projects.flatMap((p) => [p.imageUrl, ...(p.screenshots ?? []).map((s) => s.src ?? '')])

  it('exist in both sizes', () => {
    for (const src of images) {
      const small = smallImageOf(src)
      expect(small, src).toBeDefined()
      for (const file of [src, small as string]) expect(fs.existsSync(path.join(publicDir, file)), file).toBe(true)
    }
  })

  it('give every project a first screenshot that is also its cover', () => {
    for (const p of projects) {
      expect(p.screenshots?.[0]?.src, p.slug).toBe(p.imageUrl)
      expect(p.screenshots?.[0]?.alt, p.slug).toBe(p.imageAlt)
    }
  })
})
