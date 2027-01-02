import { screen, waitFor, within } from '@testing-library/react'
import { db } from '@/test/fakeServer/db'
import { renderApp } from '@/test/renderApp'

const stockOf = (sku) => db.products.find((product) => product.sku === sku).currentStock
const order = (id) => db.purchases.find((candidate) => candidate.id === id)

test('a purchasing officer writes an order and sends it for approval', async () => {
  const user = await renderApp('/purchases/new', 'PURCHASING')
  await user.selectOptions(await screen.findByLabelText('Supplier'), 'Ghouta Dairy Farms')
  await user.type(screen.getByLabelText('Expected delivery'), '2099-05-01')
  await user.selectOptions(screen.getByLabelText('Product 1'), 'Whole milk 1 L (64 in stock)')
  await user.type(screen.getByLabelText('Quantity 1'), '10')
  // The unit cost starts at the known cost price of 98.
  expect(screen.getByText('980.00', { selector: 'strong' })).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'Send for approval' }))
  expect(await screen.findByText('Waiting for approval')).toBeInTheDocument()
  expect(db.purchases[0]).toMatchObject({ status: 'PENDING', totalCost: 980 })
})

test('an order without products cannot be sent', async () => {
  const user = await renderApp('/purchases/new', 'PURCHASING')
  await screen.findByText('Ghouta Dairy Farms')
  await user.click(screen.getByRole('button', { name: 'Send for approval' }))
  expect(screen.getByText('Choose a supplier.')).toBeInTheDocument()
  expect(screen.getByText('Choose a product.')).toBeInTheDocument()
})

test('a draft can be saved and edited later', async () => {
  const user = await renderApp('/purchases/PO-1004', 'PURCHASING')
  await user.click(await screen.findByRole('link', { name: 'Edit draft' }))
  const quantity = await screen.findByLabelText('Quantity 1')
  expect(quantity).toHaveValue('10')
  await user.clear(quantity)
  await user.type(quantity, '12')
  await user.click(screen.getByRole('button', { name: 'Save draft' }))
  await waitFor(() => expect(order('PO-1004').items[0].qty).toBe(12))
  expect(order('PO-1004').status).toBe('DRAFT')
})

test('a manager approves an order, a purchasing officer cannot', async () => {
  const user = await renderApp('/purchases/PO-1006', 'MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Approve order' }))
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve order' }),
  )
  expect(await screen.findByText('Issued')).toBeInTheDocument()
  expect(order('PO-1006').decidedBy).toBe('Rana Haddad')
})

test('the approval buttons are not shown to the purchasing officer', async () => {
  await renderApp('/purchases/PO-1006', 'PURCHASING')
  expect(await screen.findByText('Waiting for approval')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Approve order' })).toBeNull()
})

test('rejecting needs a reason, which everyone can read afterwards', async () => {
  const user = await renderApp('/purchases/PO-1006', 'MANAGER')
  await user.click(await screen.findByRole('button', { name: 'Reject order' }))
  const dialog = screen.getByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Reject order' }))
  expect(within(dialog).getByText(/Write the reason/)).toBeInTheDocument()
  await user.type(within(dialog).getByLabelText('Reason'), 'Too expensive')
  await user.click(within(dialog).getByRole('button', { name: 'Reject order' }))
  expect(await screen.findByText(/Too expensive/)).toBeInTheDocument()
})

test('receiving part of a delivery raises the stock and keeps the order open', async () => {
  const before = stockOf('PAN-007')
  const user = await renderApp('/purchases/PO-1005/receive', 'INVENTORY')
  await user.type(await screen.findByLabelText('Spaghetti 500 g, units received'), '20')
  await user.type(screen.getByLabelText('Tomato paste 430 g, units received'), '0')
  await user.click(screen.getByRole('button', { name: 'Record delivery' }))

  expect(await screen.findByText('Partly received')).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: /GRN-/ })).toBeInTheDocument()
  expect(stockOf('PAN-007')).toBe(before + 20)
})

test('empty boxes are not taken as zero', async () => {
  const user = await renderApp('/purchases/PO-1005/receive', 'INVENTORY')
  await screen.findByLabelText('Spaghetti 500 g, units received')
  await user.click(screen.getByRole('button', { name: 'Record delivery' }))
  expect(screen.getAllByText('Enter what arrived, or 0 if nothing did.')).toHaveLength(2)
})

test('a clerk cannot accept more than 10% extra', async () => {
  const user = await renderApp('/purchases/PO-1002/receive', 'INVENTORY')
  await user.type(await screen.findByLabelText('Ground coffee 200 g, units received'), '27')
  await user.click(screen.getByRole('button', { name: 'Record delivery' }))
  expect(screen.getByText(/A manager must sign in and record it/)).toBeInTheDocument()
  expect(order('PO-1002').status).toBe('ISSUED')
})

test('a manager can sign off the extra units', async () => {
  const user = await renderApp('/purchases/PO-1002/receive', 'MANAGER')
  await user.type(await screen.findByLabelText('Ground coffee 200 g, units received'), '27')
  await user.click(screen.getByRole('checkbox', { name: /accept the extra units/ }))
  await user.click(screen.getByRole('button', { name: 'Record delivery' }))
  expect(await screen.findByText('Completed')).toBeInTheDocument()
})

test('extra units that were signed off before do not stop the next delivery', async () => {
  const spaghetti = order('PO-1005').items.find((item) => item.productName === 'Spaghetti 500 g')
  spaghetti.receivedQty = spaghetti.qty * 2
  const user = await renderApp('/purchases/PO-1005/receive', 'INVENTORY')
  await user.type(await screen.findByLabelText('Spaghetti 500 g, units received'), '0')
  await user.type(screen.getByLabelText('Tomato paste 430 g, units received'), '1')
  await user.click(screen.getByRole('button', { name: 'Record delivery' }))
  expect(await screen.findByText('Partly received')).toBeInTheDocument()
})

test('a low-stock product can be carried straight into a new order', async () => {
  await renderApp('/purchases/new?product=product-7', 'PURCHASING')
  await waitFor(() => expect(screen.getByLabelText('Product 1')).toHaveDisplayValue(/Labneh/))
})

test('several products from the worklist go into one order', async () => {
  const user = await renderApp('/purchases', 'PURCHASING')
  await user.click(await screen.findByRole('checkbox', { name: 'Order Bananas 1 kg' }))
  await user.click(screen.getByRole('checkbox', { name: /Order Sesame rings/ }))
  await user.click(screen.getByRole('link', { name: 'Write order for 2 products' }))
  expect(await screen.findByLabelText('Product 2')).not.toHaveValue('')
  expect(screen.queryByLabelText('Product 3')).toBeNull()
})

test('the worklist shows what is already coming instead of a new order', async () => {
  await renderApp('/purchases', 'PURCHASING')
  const worklist = await screen.findByRole('region', { name: 'Reorder worklist' })
  const paste = await within(worklist).findByRole('listitem', { name: 'Tomato paste 430 g' })
  expect(paste).toHaveTextContent('48 on the way')
  expect(within(paste).queryByRole('checkbox')).toBeNull()
  const labneh = within(worklist).getByRole('listitem', { name: 'Labneh 500 g' })
  expect(labneh).toHaveTextContent('30 waiting for approval')
})

test('the manager can approve from the overview, with the checks in view', async () => {
  const user = await renderApp('/purchases', 'MANAGER')
  const preview = await screen.findByRole('region', { name: 'Waiting for approval' })
  expect(await within(preview).findByText('Usual prices')).toBeInTheDocument()
  expect(preview).toHaveTextContent('Ghouta Dairy Farms gets nothing until you approve')
  await user.click(within(preview).getByRole('button', { name: 'Approve order' }))
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Approve order' }),
  )
  await waitFor(() => expect(order('PO-1006').status).toBe('ISSUED'))
})

test('an unusual price is pointed out before approval', async () => {
  order('PO-1006').items[0].unitCost = 200
  await renderApp('/purchases', 'MANAGER')
  expect(await screen.findByText('1 price above usual')).toBeInTheDocument()
})
