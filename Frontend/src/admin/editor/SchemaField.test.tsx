import { describe, expect, it } from 'vitest'
import { useMemo, useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import siteJson from '../../content/site.json'
import { Ctx, type EditorContext } from './context'
import { ObjectFields } from './SchemaField'
import { OPTIONAL_HINT, problemsOf, prune, recordSchema, setAt, type Json, type Obj } from './schemaForm'

// The home page's form, for the fields `keys`, as RecordEditor shows it: a draft, its problems.
let saved: Obj = {}
const Harness = ({ record, keys }: { record: Obj; keys: string[] }) => {
  const [draft, setDraft] = useState<Obj>(record)
  const problems = useMemo(() => problemsOf('site', draft), [draft])
  saved = prune(draft) as Obj
  const ctx: EditorContext = { name: 'site', record: draft, original: record, problems, skills: [], set: (path, value: Json) => setDraft((d) => setAt(d, path, value) as Obj) }
  return (
    <Ctx.Provider value={ctx}>
      <ObjectFields schema={recordSchema('site')} path={[]} keys={keys} />
    </Ctx.Provider>
  )
}
const site = (change: (s: Obj & { footer: Obj }) => void = () => {}) => {
  const s = structuredClone(siteJson[0]) as unknown as Obj & { footer: Obj }
  change(s)
  return s
}
// The hint under a field: the text after its input.
const hintOf = (label: RegExp) => screen.getByLabelText(label).parentElement!.querySelector('p')?.textContent ?? ''

describe('optional text fields in the admin', () => {
  it('say "Leave empty to hide." (with the length); required ones do not', () => {
    render(<Harness record={site((s) => (s.footer = { credit: 'Built by Satyam' }))} keys={['statusLine', 'footer']} />)
    expect(hintOf(/^Credit/)).toBe(`${OPTIONAL_HINT} · 15 / 80`)
    expect(hintOf(/^Stack/)).toBe(`${OPTIONAL_HINT} · 0 / 120`)
    expect(hintOf(/^Status line/)).not.toContain(OPTIONAL_HINT)
  })

  it('can be saved empty: emptying one leaves it out, with no problem to fix', async () => {
    render(<Harness record={site((s) => (s.footer = { credit: 'Built by Satyam', stack: 'React' }))} keys={['footer']} />)
    await userEvent.clear(screen.getByLabelText(/^Credit/))
    await userEvent.clear(screen.getByLabelText(/^Stack/))
    expect(saved.footer).toEqual({})
    expect(screen.queryByRole('alert')).toBeNull()
    expect(problemsOf('site', saved).size).toBe(0)
  })

  it('a placeholder is refused, with the message under the field', async () => {
    render(<Harness record={site()} keys={['footer']} />)
    await userEvent.type(screen.getByLabelText(/^Credit/), '.')
    expect(screen.getByRole('alert')).toHaveTextContent('Leave this empty instead of typing a placeholder.')
    expect(screen.getByLabelText(/^Credit/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('a required field left empty says "Required", not the placeholder message', async () => {
    render(<Harness record={site()} keys={['statusLine']} />)
    await userEvent.clear(screen.getByLabelText(/^Status line/))
    expect(screen.getByRole('alert')).toHaveTextContent('Required')
  })
})
