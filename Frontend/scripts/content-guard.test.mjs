// @vitest-environment node
// Everything here is made up: the terms, their hashes and the numbers.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CONTENT_TARGETS, FORBIDDEN_HASHES, checkGuard, findForbidden, findPhones, runGuard } from './content-guard.mjs'

const sha = (s) => createHash('sha256').update(s).digest('hex')
const hashes = new Set([sha('zorblat'), sha('quux widgets')])
// Put together at run time, so this file holds no long digit run itself.
const digits = (...parts) => parts.join('')
const PHONE_LIKE = digits('98765', '43210')

describe('forbidden terms', () => {
  it.each(['Zorblat', 'we met ZORBLAT.', 'zorblat-labs', 'a_zorblat_b', 'https://zorblat.example/x', '"company":"Zorblat"'])('finds the word in %j', (text) => {
    expect(findForbidden(text, hashes)).toHaveLength(1)
  })

  it.each(['Quux Widgets', 'quux-widgets', 'quux_widgets', 'QUUX\nwidgets'])('finds the two-word term in %j', (text) => {
    expect(findForbidden(text, hashes)).toHaveLength(1)
  })

  it.each(['zorblats', 'prezorblat', 'zor blat', 'quux', 'widgets quux', 'quux and widgets'])('leaves %j alone', (text) => {
    expect(findForbidden(text, hashes)).toEqual([])
  })

  it('stores the real terms as hashes only', () => {
    expect(FORBIDDEN_HASHES.size).toBe(6)
    for (const h of FORBIDDEN_HASHES) expect(h).toMatch(/^[0-9a-f]{64}$/)
  })
})

describe('phone numbers', () => {
  it.each([
    PHONE_LIKE,
    digits('+91 ', '98765 ', '43210'),
    digits('+91-', '98765-', '43210'),
    digits('(022) ', '2345 ', '6789'),
    digits('[91] ', '98765', '43210'),
    digits('tel:+91', PHONE_LIKE),
  ])('finds %j', (text) => {
    expect(findPhones(text)).toHaveLength(1)
  })

  it.each(['123456789', 'Aug 2024 – Aug 2025', '2023 - 2027', '21,257 nodes and 1,800,000 edges', '2026-12-03T00:00:00.000Z', '1234.567890'])('leaves %j alone', (text) => {
    expect(findPhones(text)).toEqual([])
  })

  it('ignores digits inside record ids', () => {
    const id = digits('970a8169-', '0413-', '4017-', '9235-', '326949800000')
    expect(findPhones(`{"id": "${id}"}`)).toEqual([])
  })

  it('ignores SVG drawing data, but only in markup and scripts, and only that', () => {
    const svg = '<svg viewBox="0 0 1024 1024"><path d="M0 0 165 330 500 500 170"/><polyline points="16 18 22 12 16 6"/></svg>'
    expect(findPhones(svg, 'public/a.svg')).toEqual([])
    expect(findPhones('{d:"M10 10 20 20 10 10",points:`16 18 22 12 16 6`}', 'dist/assets/x.js')).toEqual([])
    expect(findPhones(svg, 'src/content/projects.json')).not.toEqual([])
    expect(findPhones(`<text>${PHONE_LIKE}</text>`, 'public/a.svg')).toHaveLength(1)
    expect(findPhones(`{d:"${PHONE_LIKE}"}`, 'dist/assets/x.js')).toHaveLength(1) // a path has to start with "M"
    expect(findPhones(`{id:"M${PHONE_LIKE}"}`, 'dist/assets/x.js')).toHaveLength(1) // "id" is not "d"
  })

  it('ignores a few integer constants in built scripts and styles only', () => {
    const constant = digits('21474', '83647')
    expect(findPhones(`z-index:${constant}`, 'dist/assets/a.css')).toEqual([])
    expect(findPhones(`z-index:${constant}`, 'src/content/projects.json')).toHaveLength(1)
    expect(findPhones(PHONE_LIKE, 'dist/assets/a.js')).toHaveLength(1)
  })
})

describe('runGuard', () => {
  let root
  const write = (file, text) => {
    fs.mkdirSync(path.join(root, path.dirname(file)), { recursive: true })
    fs.writeFileSync(path.join(root, file), text)
  }
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'))
  })
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }))

  const run = () => runGuard({ root, targets: ['content', 'public'], hashes })

  it('passes clean files, and skips tests, images and missing folders', () => {
    write('content/a.json', '{"a": "fine"}')
    write('content/a.test.ts', `zorblat ${PHONE_LIKE}`)
    write('public/photo.png', `zorblat ${PHONE_LIKE}`)
    expect(run()).toEqual({ problems: [], unchecked: [], files: 1 })
    expect(runGuard({ root, targets: ['nowhere'], hashes }).files).toBe(0)
  })

  it('reports the file and line, never the term or the number', () => {
    write('content/a.json', `{\n "company": "Zorblat",\n "contact": "${PHONE_LIKE}"\n}`)
    const { problems } = run()
    expect(problems).toEqual(['content/a.json:2: forbidden term', 'content/a.json:3: looks like a phone number (10 or more digits)'])
    expect(problems.join()).not.toMatch(/zorblat/i)
    expect(problems.join()).not.toContain(PHONE_LIKE)
  })

  it('checks file names too, with the term hidden', () => {
    write('public/img/Zorblat-logo.png', 'x')
    expect(run().problems).toEqual(['public/img/*******-logo.png: forbidden term in the file name'])
  })

  it('says which PDFs it could not read', () => {
    write('public/cv.pdf', '%PDF')
    expect(run().unchecked).toEqual(['public/cv.pdf'])
  })

  it('checkGuard returns whether it passed', () => {
    const log = { log: vi.fn(), warn: vi.fn(), error: vi.fn() }
    write('content/a.txt', 'fine')
    expect(checkGuard({ root, targets: ['content'], hashes }, log)).toBe(true)
    write('content/b.txt', 'quux widgets')
    expect(checkGuard({ root, targets: ['content'], hashes }, log)).toBe(false)
    expect(JSON.stringify(log.error.mock.calls)).not.toMatch(/quux/)
  })
})

describe('this repository', () => {
  it('has a clean content and public/ folder', () => {
    const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
    expect(runGuard({ root, targets: CONTENT_TARGETS }).problems).toEqual([])
  })
})
