import { describe, expect, it } from 'vitest'
import { caseFilePath, currentAnchor, entryPath, filePath, lineRowId, workPath } from './routes'

describe('where the entries of the line open', () => {
  it.each([
    ['project', 'socra', '/projects/socra'],
    ['work', 'astro', '/work/astro'],
    ['timeline', 'cbs8', '/file/cbs8'],
    ['achievement', 'pyds', '/file/pyds'],
    ['now', 'now', '/file/now'],
  ] as const)('a %s entry opens %s at %s', (source, ref, path) => {
    expect(entryPath({ source, ref })).toBe(path)
  })

  it('builds the company, case-file and file paths', () => {
    expect(workPath('astro')).toBe('/work/astro')
    expect(caseFilePath('astro', 'gateway')).toBe('/work/astro/gateway')
    expect(filePath('ion')).toBe('/file/ion')
  })

  it('names each row of the line by its source and ref, so the same ref from two sources cannot clash', () => {
    expect(lineRowId({ source: 'project', ref: 'socra' })).toBe('journey-project-socra')
    expect(lineRowId({ source: 'timeline', ref: 'x' })).not.toBe(lineRowId({ source: 'achievement', ref: 'x' }))
  })

  it('maps the anchors from before the rename (#line, #line-…) to the new ones, and leaves others alone', () => {
    expect(currentAnchor('line')).toBe('journey')
    expect(currentAnchor('line-project-socra')).toBe('journey-project-socra')
    for (const id of ['journey', 'journey-work-astro', 'toolkit', 'terminus', 'lines', 'top']) expect(currentAnchor(id)).toBe(id)
  })
})

describe('routes.ts', () => {
  it('imports nothing: the dev server’s config loads it, and would restart on every change to what it imports (site.json, which the admin writes)', async () => {
    const fs = await import('node:fs');
    const source = fs.readFileSync(`${process.cwd()}/src/content/routes.ts`, 'utf8');
    expect(source).not.toMatch(/^\s*import\s/m);
  });
});
