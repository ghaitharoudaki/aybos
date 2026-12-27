import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { db } from '@/test/fakeServer/db'
import { renderApp } from '@/test/renderApp'
import { server } from '@/test/server'

const milkRow = () => screen.findByRole('row', { name: /Whole milk 1 L/ })
const milk = () => db.products.find((product) => product.sku === 'DAI-001')!

async function fillNewProduct(user: UserEvent, values: Record<string, string>) {
  await user.click(await screen.findByRole('button', { name: 'New product' }))
  const dialog = screen.getByRole('dialog', { name: 'New product' })
  await user.selectOptions(await within(dialog).findByLabelText('Category'), 'Dairy')
  for (const [label, value] of Object.entries(values)) {
    await user.type(within(dialog).getByLabelText(label), value)
  }
  return dialog
}

const butter = {
  'Product name': 'Butter 200 g',
  SKU: 'DAI-009',
  Barcode: '4006381333931',
  'Cost price': '90',
  'Selling price': '120',
  'Reorder level': '10',
  'Tax rate in %': '5',
}

test('a clerk registers a product and finds it in the list', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  const dialog = await fillNewProduct(user, butter)
  await user.click(within(dialog).getByRole('button', { name: 'Save product' }))

  expect(await screen.findByRole('row', { name: /Butter 200 g/ })).toHaveTextContent('120.00')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('a barcode that is already used names the other product and keeps the input', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  await milkRow()
  const dialog = await fillNewProduct(user, { ...butter, Barcode: milk().barcode })
  await user.click(within(dialog).getByRole('button', { name: 'Save product' }))

  expect(
    await within(dialog).findByText('Barcode already registered to product: Whole milk 1 L.'),
  ).toBeInTheDocument()
  expect(within(dialog).getByLabelText('Product name')).toHaveValue('Butter 200 g')
  expect(within(dialog).getByLabelText('Barcode')).toHaveFocus()
})

test('scanning into the form fills the barcode and does not save too early', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  await user.click(await screen.findByRole('button', { name: 'New product' }))
  await user.click(screen.getByLabelText('Product name'))
  await user.keyboard('4006381333931{Enter}')

  expect(screen.getByLabelText('Barcode')).toHaveValue('4006381333931')
  expect(screen.getByLabelText('Product name')).toHaveValue('')
  expect(screen.queryByText('Enter the product name.')).not.toBeInTheDocument()
})

test('a clerk cannot price below cost', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  const dialog = await fillNewProduct(user, { ...butter, 'Selling price': '80' })
  await user.click(within(dialog).getByRole('button', { name: 'Save product' }))
  expect(within(dialog).getByText(/below the cost of 90.00. Only a manager/)).toBeInTheDocument()
})

test('a manager can price below cost after confirming it', async () => {
  const user = await renderApp('/products', 'MANAGER')
  await user.click(within(await milkRow()).getByRole('button', { name: /Change price/ }))
  const dialog = screen.getByRole('dialog')
  await user.clear(within(dialog).getByLabelText('New selling price'))
  await user.type(within(dialog).getByLabelText('New selling price'), '90')
  await user.click(within(dialog).getByRole('button', { name: 'Change price' }))
  expect(milk().sellingPrice).toBe(120)

  await user.click(within(dialog).getByRole('checkbox', { name: /Sell below cost/ }))
  await user.click(within(dialog).getByRole('button', { name: 'Change price' }))
  await waitFor(() => expect(milk().sellingPrice).toBe(90))
})

test('changing prices is not offered to a clerk', async () => {
  await renderApp('/products', 'INVENTORY')
  expect(within(await milkRow()).queryByRole('button', { name: /Change price/ })).toBeNull()
})

test('a search without hits offers to reset it', async () => {
  const user = await renderApp('/products', 'MANAGER')
  await milkRow()
  await user.type(screen.getByLabelText('Search products'), 'zzz')
  expect(await screen.findByText(/No product matches these filters/)).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Reset filters' }))
  expect(await milkRow()).toBeInTheDocument()
})

test('when loading fails the page says so and can try again', async () => {
  server.use(
    http.get(
      '*/api/v1/products',
      () => HttpResponse.json({ code: 'X', message: 'Database is starting.' }, { status: 503 }),
      { once: true },
    ),
  )
  const user = await renderApp('/products', 'MANAGER')
  expect(await screen.findByText('Database is starting.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Reload' }))
  expect(await milkRow()).toBeInTheDocument()
})

test('archiving hides the product and can be undone', async () => {
  const user = await renderApp('/products', 'MANAGER')
  await user.click(within(await milkRow()).getByRole('button', { name: /Edit/ }))
  await user.click(screen.getByRole('button', { name: 'Archive product' }))
  await waitFor(() => expect(screen.queryByRole('row', { name: /Whole milk/ })).toBeNull())
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(await milkRow()).toBeInTheDocument()
})

test('a manager adds a category', async () => {
  const user = await renderApp('/products', 'MANAGER')
  await milkRow()
  await user.click(screen.getByRole('button', { name: 'Categories' }))
  await user.type(screen.getByLabelText('New category'), 'Frozen{Enter}')
  expect(await screen.findByDisplayValue('Frozen')).toBeInTheDocument()
})

test('the tax rate has to be entered, and 0 is a valid answer', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  const dialog = await fillNewProduct(user, { ...butter, 'Tax rate in %': ' ' })
  await user.click(within(dialog).getByRole('button', { name: 'Save product' }))
  expect(within(dialog).getByText(/Enter the tax rate/)).toBeInTheDocument()

  await user.type(within(dialog).getByLabelText('Tax rate in %'), '0')
  await user.click(within(dialog).getByRole('button', { name: 'Save product' }))
  expect(await screen.findByRole('row', { name: /Butter 200 g/ })).toBeInTheDocument()
  expect(db.products.at(-1)).toMatchObject({ name: 'Butter 200 g', taxRate: 0 })
})

test('a clerk sees the tax rate but cannot change it, and can still save the rest', async () => {
  const user = await renderApp('/products', 'INVENTORY')
  await user.click(within(await milkRow()).getByRole('button', { name: /Edit/ }))
  // A manager changes the rate while the clerk has the form open.
  milk().taxRate = 8

  expect(screen.getByLabelText('Tax rate in %')).toHaveAttribute('readonly')
  expect(screen.getByText('Only a manager can change the tax rate.')).toBeInTheDocument()
  await user.clear(screen.getByLabelText('Reorder level'))
  await user.type(screen.getByLabelText('Reorder level'), '25')
  await user.click(screen.getByRole('button', { name: 'Save product' }))
  await waitFor(() => expect(milk().reorderLevel).toBe(25))
  expect(milk().taxRate).toBe(8)
})

test('a manager changes the tax rate on the product form', async () => {
  const user = await renderApp('/products', 'MANAGER')
  await user.click(within(await milkRow()).getByRole('button', { name: /Edit/ }))
  await user.clear(screen.getByLabelText('Tax rate in %'))
  await user.type(screen.getByLabelText('Tax rate in %'), '7.5')
  await user.click(screen.getByRole('button', { name: 'Save product' }))
  await waitFor(() => expect(milk().taxRate).toBe(7.5))
})
