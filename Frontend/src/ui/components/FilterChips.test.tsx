import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { FilterChips, type Chip } from './FilterChips'

const chips: Chip[] = [
  { id: 'all', label: 'All', count: 7 },
  { id: 'edu', label: 'Education', count: 3 },
  { id: 'work', label: 'Work', count: 0 },
  { id: 'hack', label: 'Hackathons', count: 4 },
]

const Harness = ({ initial = 'all', onChange, status }: { initial?: string; onChange?: (id: string) => void; status?: string }) => {
  const [value, setValue] = useState(initial)
  return (
    <FilterChips
      label="Filter"
      chips={chips}
      value={value}
      status={status}
      onChange={(id) => {
        setValue(id)
        onChange?.(id)
      }}
    />
  )
}

describe('FilterChips', () => {
  it('is a labelled group of buttons, each showing its count', () => {
    render(<Harness />)
    const group = screen.getByRole('group', { name: 'Filter' })
    expect(within(group).getAllByRole('button').map((b) => b.textContent)).toEqual(['All7', 'Education3', 'Hackathons4'])
  })

  it('hides a chip with no items, but never the "All" chip', () => {
    render(<FilterChips label="f" chips={[{ id: 'all', label: 'All', count: 0 }, { id: 'a', label: 'A', count: 0 }]} value="all" onChange={() => undefined} />)
    expect(screen.getByRole('button', { name: /All/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^A0$/ })).not.toBeInTheDocument()
  })

  it('marks the chosen chip with aria-pressed', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Education/ })).toHaveAttribute('aria-pressed', 'false')
    await user.click(screen.getByRole('button', { name: /Education/ }))
    expect(screen.getByRole('button', { name: /Education/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'false')
  })

  it('pressing the chip that is on goes back to All; pressing All stays on All', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)
    await user.click(screen.getByRole('button', { name: /Hackathons/ }))
    await user.click(screen.getByRole('button', { name: /Hackathons/ }))
    expect(onChange.mock.calls.map((c) => c[0])).toEqual(['hack', 'all'])
    await user.click(screen.getByRole('button', { name: /All/ }))
    expect(onChange).toHaveBeenLastCalledWith('all')
    expect(screen.getByRole('button', { name: /All/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('has a polite live region for the result count, not shown on screen', () => {
    render(<Harness status="Showing 4 hackathons" />)
    const region = screen.getByRole('status')
    expect(region).toHaveAttribute('aria-live', 'polite')
    expect(region).toHaveTextContent('Showing 4 hackathons')
    expect(region.className).toContain('sr-only')
  })
})
