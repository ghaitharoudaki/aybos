import { screen, within } from '@testing-library/react'
import { db } from '@/test/fakeServer/db'
import { renderApp } from '@/test/renderApp'

const taskNamed = async (name: RegExp) =>
  (await screen.findByRole('heading', { name })).closest('li')!

test('the manager is told how many things need attention, the approval first', async () => {
  await renderApp('/today', 'MANAGER')
  expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(
    /Rana. \d things need you/,
  )
  const task = await taskNamed(/Approve PO-1006 to Ghouta Dairy Farms, 7,770.00/)
  expect(task).toHaveTextContent('Nothing is ordered until you approve')
  expect(within(task).getByRole('link', { name: 'Review order' })).toHaveAttribute(
    'href',
    '/purchases/PO-1006',
  )
  expect(await screen.findByText('Sales today')).toBeInTheDocument()
})

test('a purchasing officer is sent straight to an order for everything that ran low', async () => {
  const user = await renderApp('/today', 'PURCHASING')
  const task = await taskNamed(/Order \d products/)
  await user.click(within(task).getByRole('link', { name: 'Write the order' }))
  expect(await screen.findByLabelText('Product 1')).not.toHaveValue('')
  expect(screen.getByLabelText('Product 2')).not.toHaveValue('')
})

test('products that are already on order are not asked for again', async () => {
  const user = await renderApp('/today', 'PURCHASING')
  const task = await taskNamed(/Order \d products/)
  // Tomato paste is on PO-1005 and labneh is on PO-1006.
  expect(task).not.toHaveTextContent('Tomato paste')
  expect(task).not.toHaveTextContent('Labneh')
  await user.click(within(task).getByRole('link'))
  expect(await screen.findByLabelText('Product 1')).toBeInTheDocument()
})

test('a clerk sees the delivery that is due today and no sales figures', async () => {
  await renderApp('/today', 'INVENTORY')
  const task = await taskNamed(/Receive PO-1005 from Barada Foods Trading/)
  expect(task).toHaveTextContent('due today')
  expect(screen.queryByText('Sales today')).toBeNull()
})

test('when nothing is left to do the page says so', async () => {
  db.products.forEach((product) => (product.currentStock = 500))
  db.purchases = []
  await renderApp('/today', 'INVENTORY')
  expect(await screen.findByText(/You are all caught up/)).toBeInTheDocument()
  expect(screen.getByText(/All inventory levels healthy. Zero alerts./)).toBeInTheDocument()
})
