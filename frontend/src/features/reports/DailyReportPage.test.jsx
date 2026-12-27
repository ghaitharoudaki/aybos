import { fireEvent, screen } from '@testing-library/react'
import { renderApp } from '@/test/renderApp'

test('shows revenue, cash, card, tax and the five best sellers for today', async () => {
  await renderApp('/reports', 'MANAGER')
  expect(await screen.findByRole('heading', { name: 'Revenue' })).toBeInTheDocument()
  for (const label of ['Cash', 'Card', 'Tax included', 'Sales', 'Average basket']) {
    expect(screen.getAllByText(label).length).toBeGreaterThan(0)
  }
  // One header row and five products.
  expect(screen.getAllByRole('row')).toHaveLength(6)
  expect(screen.getByRole('button', { name: 'Print report' })).toBeInTheDocument()
})

test('a day without sales says so and cannot be printed', async () => {
  await renderApp('/reports', 'MANAGER')
  fireEvent.change(await screen.findByLabelText('Day'), { target: { value: '2020-01-01' } })
  expect(await screen.findByText(/No sales activity recorded for 1 Jan 2020/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Print report' })).toBeNull()
})
