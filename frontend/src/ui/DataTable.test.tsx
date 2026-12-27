import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { DataTable } from './DataTable'

const loaded = { isPending: false, isError: false, error: null, refetch: vi.fn() } as never
const numbers = Array.from({ length: 60 }, (_, index) => index + 1)

function NumberTable() {
  return (
    <DataTable
      caption="Numbers"
      noun="numbers"
      query={loaded}
      rows={numbers}
      totalCount={60}
      columns={[{ header: 'Value', cell: (value) => `No. ${value}`, sortBy: (value) => value }]}
      rowKey={String}
      emptyMessage="Nothing"
    />
  )
}

test('a long list is split into pages and always says how much there is', async () => {
  const user = userEvent.setup()
  render(<NumberTable />)
  expect(screen.getByText('1–50 of 60 numbers')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Next' }))
  expect(screen.getByText('51–60 of 60 numbers')).toBeInTheDocument()
})

test('sorting covers the whole list, not only the visible page', async () => {
  const user = userEvent.setup()
  render(<NumberTable />)
  await user.click(screen.getByRole('button', { name: /Value/ }))
  await user.click(screen.getByRole('button', { name: /Value/ }))
  expect(screen.getAllByRole('cell')[0]).toHaveTextContent('No. 60')
  expect(screen.getByRole('columnheader')).toHaveAttribute('aria-sort', 'descending')
})
