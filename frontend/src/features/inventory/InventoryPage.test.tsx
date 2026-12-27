import { screen, within } from '@testing-library/react'
import { renderApp } from '@/test/renderApp'

const milkRow = () => screen.findByRole('row', { name: /Whole milk 1 L/ })

test('the list can be narrowed to what needs reordering', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await milkRow()
  await user.selectOptions(screen.getByLabelText('Stock level'), 'Needs reordering')
  expect(screen.queryByRole('row', { name: /Whole milk/ })).toBeNull()
  expect(screen.getByRole('row', { name: /Labneh/ })).toHaveTextContent('Out of stock')
})

test('a write-off needs a reason, a quantity and a note', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await user.click(within(await milkRow()).getByRole('button', { name: /Write off/ }))
  await user.click(screen.getByRole('button', { name: 'Write off stock' }))
  expect(screen.getByText('Choose what happened.')).toBeInTheDocument()
  expect(screen.getByText(/Enter how many units/)).toBeInTheDocument()
  expect(screen.getByText(/Write a short note/)).toBeInTheDocument()
})

test('a write-off cannot take more than is on hand', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await user.click(within(await milkRow()).getByRole('button', { name: /Write off/ }))
  await user.type(screen.getByLabelText('Units to write off'), '65')
  await user.click(screen.getByRole('button', { name: 'Write off stock' }))
  expect(
    screen.getByText('Cannot write off 65 units. Total on hand is only 64.'),
  ).toBeInTheDocument()
})

test('a write-off lowers the stock and shows up in the ledger', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await user.click(within(await milkRow()).getByRole('button', { name: /Write off/ }))
  await user.selectOptions(screen.getByLabelText('What happened'), 'Damaged')
  await user.type(screen.getByLabelText('Units to write off'), '4')
  await user.type(screen.getByLabelText('Note'), 'Crate fell from the shelf')
  expect(screen.getByText('Stock goes from 64 to 60.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Write off stock' }))

  await user.click(await screen.findByRole('link', { name: 'Whole milk 1 L' }))
  const entry = await screen.findByRole('row', { name: /Crate fell from the shelf/ })
  expect(entry).toHaveTextContent('Damaged')
  expect(entry).toHaveTextContent('−4')
  expect(entry).toHaveTextContent('60')
})
