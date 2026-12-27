import { screen, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { renderApp } from '@/test/renderApp'

async function openMilk(user: UserEvent) {
  await user.click(await screen.findByRole('link', { name: /Whole milk 1 L/ }))
  return screen.findByRole('heading', { name: 'Whole milk 1 L' })
}

async function startWriteOff(user: UserEvent) {
  await openMilk(user)
  await user.click(screen.getByRole('button', { name: 'Write off stock' }))
  return screen.getByRole('dialog')
}

test('the most urgent products are at the top of the list', async () => {
  await renderApp('/inventory', 'INVENTORY')
  await screen.findByRole('link', { name: /Whole milk/ })
  const products = within(screen.getByRole('list', { name: 'Products' })).getAllByRole('link')
  expect(products[0]).toHaveTextContent('Out of stock')
  expect(products.at(-1)).toHaveTextContent('Healthy')
})

test('the list can be narrowed to what needs reordering', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await screen.findByRole('link', { name: /Whole milk/ })
  await user.selectOptions(screen.getByLabelText('Stock level'), 'Needs reordering')
  expect(screen.queryByRole('link', { name: /Whole milk/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Labneh/ })).toBeInTheDocument()
})

test('a product shows how long it will last and what is on its way', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  await user.click(await screen.findByRole('link', { name: /Ground coffee/ }))
  await screen.findByRole('heading', { name: 'Ground coffee 200 g' })
  expect(await screen.findByText(/^\d+ days? left$/)).toBeInTheDocument()
  const orders = screen.getByRole('region', { name: 'On the way' })
  expect(within(orders).getByRole('link', { name: 'PO-1002' })).toBeInTheDocument()
  expect(orders).toHaveTextContent('24 units')
})

test('a write-off needs a reason, a quantity and a note', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  const dialog = await startWriteOff(user)
  await user.click(within(dialog).getByRole('button', { name: 'Write off stock' }))
  expect(screen.getByText('Choose what happened.')).toBeInTheDocument()
  expect(screen.getByText(/Enter how many units/)).toBeInTheDocument()
  expect(screen.getByText(/Write a short note/)).toBeInTheDocument()
})

test('a write-off cannot take more than is on hand', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  const dialog = await startWriteOff(user)
  await user.type(within(dialog).getByLabelText('Units to write off'), '65')
  await user.click(within(dialog).getByRole('button', { name: 'Write off stock' }))
  expect(
    screen.getByText('Cannot write off 65 units. Total on hand is only 64.'),
  ).toBeInTheDocument()
})

test('a write-off lowers the stock and shows up in the ledger', async () => {
  const user = await renderApp('/inventory', 'INVENTORY')
  const dialog = await startWriteOff(user)
  await user.selectOptions(within(dialog).getByLabelText('What happened'), 'Damaged')
  await user.type(within(dialog).getByLabelText('Units to write off'), '4')
  await user.type(within(dialog).getByLabelText('Note'), 'Crate fell from the shelf')
  expect(screen.getByText('Stock goes from 64 to 60.')).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Write off stock' }))

  const entry = await screen.findByRole('row', { name: /Crate fell from the shelf/ })
  expect(entry).toHaveTextContent('Damaged')
  expect(entry).toHaveTextContent('−4')
  expect(entry).toHaveTextContent('60')
})
