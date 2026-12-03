import { describe, expect, it } from 'vitest'
import { imageRefsOf } from './validate'

describe('imageRefsOf', () => {
  it('lists the cover, the architecture figure and every screenshot with their paths', () => {
    expect(
      imageRefsOf('projects', {
        imageUrl: '/project_images/a.png',
        architectureImage: { src: '/project_images/arch.png', alt: 'x' },
        screenshots: [{ src: '/project_images/s1.png', alt: 'a' }, { src: 'https://cdn.example/s2.png', alt: 'b' }],
      })
    ).toEqual([
      { path: 'imageUrl', ref: '/project_images/a.png' },
      { path: 'architectureImage.src', ref: '/project_images/arch.png' },
      { path: 'screenshots[0].src', ref: '/project_images/s1.png' },
      { path: 'screenshots[1].src', ref: 'https://cdn.example/s2.png' },
    ])
  })

  it('lists an achievement thumbnail and credential path', () => {
    expect(imageRefsOf('achievements', { image: '/achievement_images/a.webp', credentialUrl: '/certs/a.pdf' })).toEqual([
      { path: 'image', ref: '/achievement_images/a.webp' },
      { path: 'credentialUrl', ref: '/certs/a.pdf' },
    ])
  })

  it('skips missing, blank and malformed values, and files with no image fields', () => {
    expect(imageRefsOf('projects', { imageUrl: '', architectureImage: null, screenshots: 'nope' })).toEqual([])
    expect(imageRefsOf('projects', { screenshots: [null, {}, { src: 5 }] })).toEqual([])
    expect(imageRefsOf('timeline', { image: '/x.png' })).toEqual([])
    expect(imageRefsOf('techStacks', {})).toEqual([])
  })
})
