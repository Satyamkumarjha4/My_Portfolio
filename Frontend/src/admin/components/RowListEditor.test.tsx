import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import RowListEditor from './RowListEditor'

interface Row {
  text: string
}

const Harness = ({ initial = [], max, onChange }: { initial?: Row[]; max?: number; onChange?: (rows: Row[]) => void }) => {
  const [rows, setRows] = useState<Row[]>(initial)
  return (
    <RowListEditor<Row>
      label="Feature"
      rows={rows}
      max={max}
      onChange={(next) => {
        setRows(next)
        onChange?.(next)
      }}
      newRow={() => ({ text: '' })}
      addLabel="Add feature"
      renderRow={(row, update, i) => <input aria-label={`text ${i + 1}`} value={row.text} onChange={(e) => update({ text: e.target.value })} />}
    />
  )
}

const values = () => screen.queryAllByRole('textbox').map((el) => (el as HTMLInputElement).value)

describe('RowListEditor', () => {
  it('shows an empty state and adds rows', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText('None yet.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add feature' }))
    await user.click(screen.getByRole('button', { name: 'Add feature' }))
    expect(values()).toEqual(['', ''])
    expect(screen.queryByText('None yet.')).not.toBeInTheDocument()
  })

  it('edits one row without touching the others', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness initial={[{ text: 'a' }, { text: 'b' }]} onChange={onChange} />)
    await user.type(screen.getByLabelText('text 2'), 'x')
    expect(values()).toEqual(['a', 'bx'])
    expect(onChange).toHaveBeenLastCalledWith([{ text: 'a' }, { text: 'bx' }])
  })

  it('removes a row', async () => {
    const user = userEvent.setup()
    render(<Harness initial={[{ text: 'a' }, { text: 'b' }, { text: 'c' }]} />)
    await user.click(screen.getByRole('button', { name: 'Remove Feature 2' }))
    expect(values()).toEqual(['a', 'c'])
  })

  it('moves rows up and down, and disables the buttons at the ends', async () => {
    const user = userEvent.setup()
    render(<Harness initial={[{ text: 'a' }, { text: 'b' }, { text: 'c' }]} />)
    expect(screen.getByRole('button', { name: 'Move Feature 1 up' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Move Feature 3 down' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Move Feature 3 up' }))
    expect(values()).toEqual(['a', 'c', 'b'])
    await user.click(screen.getByRole('button', { name: 'Move Feature 1 down' }))
    expect(values()).toEqual(['c', 'a', 'b'])
  })

  it('stops adding at max and shows the count', async () => {
    const user = userEvent.setup()
    render(<Harness initial={[{ text: 'a' }]} max={2} />)
    expect(screen.getByText('1 / 2')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add feature' }))
    expect(screen.getByRole('button', { name: 'Add feature' })).toBeDisabled()
    expect(values()).toEqual(['a', ''])
  })
})
