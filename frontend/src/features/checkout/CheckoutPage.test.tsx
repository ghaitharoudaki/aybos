import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { db } from '@/test/fakeServer/db'
import { renderApp } from '@/test/renderApp'
import { server } from '@/test/server'

const productBySku = (sku: string) => db.products.find((product) => product.sku === sku)!
const barcodeOf = (sku: string) => productBySku(sku).barcode

async function openCheckout() {
  const user = await renderApp('/checkout', 'CASHIER')
  await screen.findByRole('button', { name: /^Whole milk 1 L/ })
  return user
}

async function scan(user: UserEvent, sku: string) {
  await user.keyboard(`${barcodeOf(sku)}{Enter}`)
  await screen.findByRole('row', { name: new RegExp(productBySku(sku).name) })
}

const rowOf = (sku: string) => screen.getByRole('row', { name: new RegExp(productBySku(sku).name) })

test('scanning adds the product, and scanning it again raises the quantity', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await scan(user, 'BAK-001')
  await user.keyboard(`${barcodeOf('DAI-001')}{Enter}`)

  await waitFor(() => expect(within(rowOf('DAI-001')).getByText('240.00')).toBeInTheDocument())
  // 2 x 120 + 1 x 40 = 280. The milk is taxed at 5%, the bread is not taxed.
  expect(screen.getByText('12.00')).toBeInTheDocument()
  expect(screen.getByText('292.00')).toBeInTheDocument()
})

test('an unknown barcode is reported and leaves the cart alone', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('4006381333931{Enter}')

  expect(await screen.findByText(/Unrecognized barcode: 4006381333931/)).toBeInTheDocument()
  expect(screen.getAllByRole('row')).toHaveLength(2) // the header and the milk
})

test('the cashier sees the products on sale and adds one with a click', async () => {
  productBySku('BAK-001').status = 'ARCHIVED'
  const user = await openCheckout()
  await user.click(await screen.findByRole('button', { name: /^Whole milk 1 L/ }))
  await user.click(screen.getByRole('button', { name: /^Whole milk 1 L.*in stock/ }))

  await waitFor(() => expect(within(rowOf('DAI-001')).getByText('240.00')).toBeInTheDocument())
  expect(screen.queryByText(productBySku('BAK-001').name)).not.toBeInTheDocument()
  expect(screen.getByLabelText('Scan a barcode or search for a product')).toHaveFocus()
})

test('a category shows only its own products', async () => {
  const user = await openCheckout()
  await user.click(await screen.findByRole('button', { name: 'Dairy' }))

  const list = within(screen.getByRole('region', { name: 'Products' }))
  const dairyCount = db.products.filter((product) => product.categoryName === 'Dairy').length
  expect(list.getAllByRole('listitem')).toHaveLength(dairyCount)
  expect(list.queryByText(productBySku('BAK-001').name)).not.toBeInTheDocument()
})

test('typing part of a name and pressing Enter adds the only match', async () => {
  const user = await openCheckout()
  await user.keyboard('whole mi{Enter}')
  expect(await screen.findByRole('row', { name: /Whole milk 1 L/ })).toBeInTheDocument()
})

test('a name that fits several products adds nothing until one is chosen', async () => {
  const user = await openCheckout()
  await user.keyboard('DAI{Enter}')
  expect(await screen.findByText(/products match "DAI"/)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('a barcode that was only half read never adds a guess', async () => {
  const user = await openCheckout()
  const halfBarcode = barcodeOf('DAI-001').slice(0, -1)
  await user.keyboard(`${halfBarcode}{Enter}`)
  expect(await screen.findByText(/Unrecognized barcode/)).toBeInTheDocument()
  expect(screen.queryByRole('table')).not.toBeInTheDocument()
})

test('a scanner that pauses inside a barcode still adds the product', async () => {
  const user = await openCheckout()
  const barcode = barcodeOf('DAI-001')
  await user.keyboard(barcode.slice(0, 5))
  await new Promise((resolve) => setTimeout(resolve, 60))
  await user.keyboard(`${barcode.slice(5)}{Enter}`)
  expect(await screen.findByRole('row', { name: /Whole milk 1 L/ })).toBeInTheDocument()
})

test('a barcode left in the search field never replaces the one that is scanned', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard(barcodeOf('BAK-001'))
  await user.keyboard('{F2}') // the cursor is now in the quantity
  await new Promise((resolve) => setTimeout(resolve, 60))
  await scan(user, 'HOU-001')
  expect(screen.queryByRole('row', { name: /Flat bread/ })).not.toBeInTheDocument()
})

test('plus and minus change the quantity, and minus on the last unit removes the line', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.click(screen.getByRole('button', { name: 'One more Whole milk 1 L' }))
  expect(within(rowOf('DAI-001')).getByText('240.00')).toBeInTheDocument()

  await user.click(screen.getByRole('button', { name: 'One less Whole milk 1 L' }))
  await user.click(screen.getByRole('button', { name: 'One less Whole milk 1 L' }))
  expect(screen.getByText('Ready for the next customer')).toBeInTheDocument()
})

test('a whole cash sale works with the keyboard alone', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard('200{Enter}')

  const done = await screen.findByRole('dialog', { name: 'Sale complete' })
  // 120 + 5% tax = 126, and 200 - 126 = 74.
  expect(within(done).getByTestId('change-due')).toHaveTextContent('74.00')

  await user.keyboard('{Enter}')
  expect(await screen.findByText('Ready for the next customer')).toBeInTheDocument()
  expect(screen.getByLabelText('Scan a barcode or search for a product')).toHaveFocus()
  expect(productBySku('DAI-001').currentStock).toBe(63)
})

test('too little cash is refused with the missing amount', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard('100{Enter}')
  expect(await screen.findByText('26.00 is still missing.')).toBeInTheDocument()
})

test('F9 switches to card, which needs no amount', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard('{F9}')
  await user.keyboard('{F12}')
  expect(await screen.findByRole('dialog', { name: 'Sale complete' })).toHaveTextContent('Card')
})

test('a scan during payment never ends up as the cash amount', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard(`${barcodeOf('BAK-001')}{Enter}`)

  expect(await screen.findByText(/Scan ignored/)).toBeInTheDocument()
  expect(screen.getByLabelText('Cash received')).toHaveValue('')
  expect(screen.queryByRole('dialog', { name: 'Sale complete' })).not.toBeInTheDocument()
})

test('F2 changes the quantity and F4 removes the line', async () => {
  const user = await openCheckout()
  await scan(user, 'BAK-001')
  await scan(user, 'DAI-001')
  await user.keyboard('{F2}')
  await user.keyboard('5{Enter}')
  expect(within(rowOf('DAI-001')).getByText('600.00')).toBeInTheDocument()

  await user.keyboard('{F4}')
  expect(screen.queryByRole('row', { name: /Whole milk/ })).not.toBeInTheDocument()
  expect(rowOf('BAK-001')).toBeInTheDocument()
})

test('clearing the sale can be undone', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F8}')
  expect(screen.getByText('Ready for the next customer')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Undo' }))
  expect(rowOf('DAI-001')).toBeInTheDocument()
})

test('a product with no stock is flagged on its line', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-004')
  expect(within(rowOf('DAI-004')).getByText(/Out of stock/)).toBeInTheDocument()
})

test('when another till took the last unit, the sale stays open and shows what is left', async () => {
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  productBySku('DAI-001').currentStock = 0

  await user.keyboard('{F12}')
  await user.keyboard('200{Enter}')

  expect(await screen.findByText(/The sale was not completed/)).toBeInTheDocument()
  expect(within(rowOf('DAI-001')).getByText(/Out of stock/)).toBeInTheDocument()
})

test('the till never sends a price', async () => {
  let sent: unknown
  server.use(
    http.post('*/api/v1/sales/checkout', async ({ request }) => {
      sent = await request.json()
      return HttpResponse.json({ code: 'STOP', message: 'stop' }, { status: 500 })
    }),
  )
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard('200{Enter}')
  await screen.findByText('stop')
  expect(sent).toEqual({
    items: [{ productId: productBySku('DAI-001').id, qty: 1 }],
    tenderType: 'CASH',
    tenderAmount: 200,
  })
})

test('trying again after a lost connection cannot charge the customer twice', async () => {
  const keys: (string | null)[] = []
  server.use(
    http.post('*/api/v1/sales/checkout', ({ request }) => {
      keys.push(request.headers.get('Idempotency-Key'))
      if (keys.length === 1) return HttpResponse.error()
      return undefined // the second try goes on to the normal mock server
    }),
  )
  const user = await openCheckout()
  await scan(user, 'DAI-001')
  await user.keyboard('{F12}')
  await user.keyboard('200{Enter}')
  await screen.findByText(/server cannot be reached/)
  await user.click(screen.getByRole('button', { name: /Complete sale/ }))
  await screen.findByRole('dialog', { name: 'Sale complete' })

  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0])
})

test('the total on screen is exactly what the server charges, with mixed tax rates', async () => {
  const user = await openCheckout()
  await scan(user, 'BAK-001') // 40 without tax
  await scan(user, 'DAI-001') // 120 at 5%
  await scan(user, 'HOU-001') // 150 at 10%
  expect(screen.getByText('331.00')).toBeInTheDocument()

  await user.keyboard('{F12}')
  await user.keyboard('331{Enter}')
  const done = await screen.findByRole('dialog', { name: 'Sale complete' })
  expect(within(done).getByTestId('change-due')).toHaveTextContent('0.00')
  expect(db.receipts.at(-1)).toMatchObject({ subtotal: 310, tax: 21, total: 331 })
})
