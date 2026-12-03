import { describe, expect, it } from 'vitest'
import { resolveReadmeSource, sourceHtmlUrl } from './source'
import projectsJson from '../projects.json'
import type { Project } from '../schema'

const url = (githubUrl: string, readme?: Project['readme']) => resolveReadmeSource({ githubUrl, readme })
const source = (githubUrl: string, readme?: Project['readme']) => {
  const r = url(githubUrl, readme)
  if (r.kind !== 'source') throw new Error(`expected a source, got ${JSON.stringify(r)}`)
  return r.source
}
const skipped = (githubUrl: string, readme?: Project['readme']) => {
  const r = url(githubUrl, readme)
  if (r.kind !== 'skipped') throw new Error(`expected skipped, got ${JSON.stringify(r)}`)
  return r.reason
}

describe('resolveReadmeSource from githubUrl', () => {
  it.each([
    'https://github.com/Satyamkumarjha4/Car_Price_Predictor',
    'https://github.com/Satyamkumarjha4/Car_Price_Predictor/',
    'https://www.github.com/Satyamkumarjha4/Car_Price_Predictor',
    'http://github.com/Satyamkumarjha4/Car_Price_Predictor',
    'https://github.com/Satyamkumarjha4/Car_Price_Predictor.git',
    'https://github.com/Satyamkumarjha4/Car_Price_Predictor?tab=readme-ov-file#readme',
    'https://github.com/Satyamkumarjha4/Car_Price_Predictor/issues',
  ])('a repository URL gives the repository root: %s', (u) => {
    expect(source(u)).toEqual({ owner: 'Satyamkumarjha4', repo: 'Car_Price_Predictor', ref: undefined, path: undefined })
  })

  it('a /tree/<ref>/<folder> URL gives that folder at that ref', () => {
    expect(source('https://github.com/o/r/tree/dev/apps/web')).toEqual({ owner: 'o', repo: 'r', ref: 'dev', path: 'apps/web' })
    expect(source('https://github.com/o/r/tree/v1.0/')).toEqual({ owner: 'o', repo: 'r', ref: 'v1.0', path: undefined })
    expect(source('https://github.com/o/r/tree/main')).toEqual({ owner: 'o', repo: 'r', ref: 'main', path: undefined })
  })

  it('a /blob/ URL (one file) is skipped: a file says nothing about the project', () => {
    expect(skipped('https://github.com/Satyamkumarjha4/tasks/blob/main/app.py')).toBe('file')
  })

  it('a user or organisation page is skipped', () => {
    expect(skipped('https://github.com/binge-plus')).toBe('profile')
    expect(skipped('https://github.com/binge-plus/')).toBe('profile')
    expect(skipped('https://github.com')).toBe('profile')
  })

  it('anything not on github.com, or not a URL, is skipped', () => {
    expect(skipped('https://gitlab.com/o/r')).toBe('not-github')
    expect(skipped('https://github.com.evil.example/o/r')).toBe('not-github')
    expect(skipped('https://evil.example/github.com/o/r')).toBe('not-github')
    expect(skipped('ftp://github.com/o/r')).toBe('not-github')
    expect(skipped('not a url')).toBe('not-github')
    expect(skipped('')).toBe('not-github')
  })

  it('refuses owner or repo names GitHub could not have (no path tricks)', () => {
    expect(url('https://github.com/o/..').kind).toBe('skipped') // the URL parser folds it to github.com/
    expect(url('https://github.com/o/r/../../x/y').kind).toBe('source') // folded to github.com/x/y: still a plain repository
    expect(skipped('https://github.com/o%2Fx/r')).toBe('not-github')
  })
})

describe('resolveReadmeSource with an explicit readme setting', () => {
  it('readme: false is skipped, whatever the URL', () => {
    expect(skipped('https://github.com/o/r', false)).toBe('disabled')
  })

  it('an explicit repository wins over githubUrl, with its folder and ref', () => {
    expect(source('https://github.com/binge-plus', { repo: 'binge-plus/BINGE-PLUS' })).toEqual({ owner: 'binge-plus', repo: 'BINGE-PLUS', ref: undefined, path: undefined })
    expect(source('https://github.com/x/y/blob/main/a.py', { repo: 'o/r', path: '/apps/web/', ref: ' dev ' })).toEqual({ owner: 'o', repo: 'r', ref: 'dev', path: 'apps/web' })
  })

  it('blank path and ref are treated as absent', () => {
    expect(source('https://github.com/x/y', { repo: 'o/r', path: '', ref: '  ' })).toEqual({ owner: 'o', repo: 'r', ref: undefined, path: undefined })
  })

  it('a malformed explicit repository is skipped rather than guessed', () => {
    expect(skipped('https://github.com/x/y', { repo: 'not a repo' })).toBe('not-github')
    expect(skipped('https://github.com/x/y', { repo: '../../etc' })).toBe('not-github')
  })
})

describe('the real projects', () => {
  const real = projectsJson as unknown as Project[]
  const bySlug = Object.fromEntries(real.map((p) => [p.slug, resolveReadmeSource(p)]))
  const repo = (name: string) => ({ kind: 'source', source: { owner: 'Satyamkumarjha4', repo: name, ref: undefined, path: undefined } })

  it('only the projects with a public repository of their own get a README', () => {
    expect(bySlug.med).toEqual(repo('Med_Predict'))
    expect(bySlug.dbllm).toEqual(repo('DBLLM'))
    expect(bySlug.movie).toEqual(repo('Movie_Recomendation_System'))
    expect(bySlug.food).toEqual(repo('FoodDetection'))
    expect(bySlug.car).toEqual(repo('Car_Price_Predictor'))
    expect(Object.values(bySlug).filter((r) => r.kind === 'source')).toHaveLength(5)
  })

  it('the others are switched off by their readme setting', () => {
    for (const slug of ['socra', 'lab', 'ttt', 'binge', 'contact']) expect(bySlug[slug], slug).toEqual({ kind: 'skipped', reason: 'disabled' })
  })

  it('Socra, Lab booking software and Contact Manager carry no repository link at all', () => {
    for (const slug of ['socra', 'lab', 'contact']) {
      const p = real.find((x) => x.slug === slug)!
      expect(p.githubUrl, slug).toBeUndefined()
      expect(resolveReadmeSource({ githubUrl: p.githubUrl }), slug).toEqual({ kind: 'skipped', reason: 'not-github' })
    }
  })
})

describe('sourceHtmlUrl', () => {
  it('links the repository, a folder, or a folder at a ref', () => {
    expect(sourceHtmlUrl({ owner: 'o', repo: 'r' })).toBe('https://github.com/o/r')
    expect(sourceHtmlUrl({ owner: 'o', repo: 'r', ref: 'dev' })).toBe('https://github.com/o/r/tree/dev')
    expect(sourceHtmlUrl({ owner: 'o', repo: 'r', path: 'apps/web' })).toBe('https://github.com/o/r/tree/HEAD/apps/web')
    expect(sourceHtmlUrl({ owner: 'o', repo: 'r', ref: 'dev', path: 'apps/web' })).toBe('https://github.com/o/r/tree/dev/apps/web')
  })
})
