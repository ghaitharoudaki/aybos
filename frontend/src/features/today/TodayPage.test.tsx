import { screen, within } from '@testing-library/react'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/renderApp'

test('the manager sees sales, approvals and stock alerts', async () => {
  await renderApp('/today', 'MANAGER')
  expect(await screen.findByText('Sales today')).toBeInTheDocument()
  expect(await screen.findByRole('link', { name: 'PO-1006' })).toBeInTheDocument()
  expect(await screen.findByRole('row', { name: /Labneh.*Out of stock/ })).toBeInTheDocument()
})

test('the most urgent products come first', async () => {
  await renderApp('/today', 'PURCHASING')
  await screen.findByRole('row', { name: /Labneh/ })
  const levels = screen.getAllByText(/^(Out of stock|Critical|Low)$/).map((tag) => tag.textContent)
  expect(levels).toEqual(['Out of stock', 'Out of stock', 'Critical', 'Critical', 'Low', 'Low'])
})

test('a purchasing officer goes from an alert straight to a filled-in order', async () => {
  const user = await renderApp('/today', 'PURCHASING')
  const row = await screen.findByRole('row', { name: /Labneh/ })
  await user.click(within(row).getByRole('link', { name: 'Order Labneh 500 g' }))
  expect(await screen.findByLabelText('Product 1')).toHaveDisplayValue(/Labneh/)
  expect(screen.getByLabelText('Quantity 1')).toHaveValue('28')
})

test('a clerk sees expected deliveries but no sales figures', async () => {
  await renderApp('/today', 'INVENTORY')
  expect(await screen.findByRole('link', { name: 'PO-1005' })).toBeInTheDocument()
  expect(screen.queryByText('Sales today')).toBeNull()
  expect(screen.queryByRole('link', { name: /^Order / })).toBeNull()
})

test('when everything is in stock the page says so', async () => {
  db.products.forEach((product) => (product.currentStock = 500))
  await renderApp('/today', 'INVENTORY')
  expect(await screen.findByText('All inventory levels healthy. Zero alerts.')).toBeInTheDocument()
})
