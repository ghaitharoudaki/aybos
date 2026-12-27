import { as, productBySku, sql } from './testApi.js'

async function checkout(items: { productId: string; qty: number }[], changes = {}, key?: string) {
  const call = (await as('CASHIER')).post('/sales/checkout')
  if (key) call.set('Idempotency-Key', key)
  return call.send({ items, tenderType: 'CASH', tenderAmount: 1000, ...changes })
}

test('a sale charges server prices, taxes each line, lowers stock and writes the ledger', async () => {
  const bread = await productBySku('BAK-001') // 40 without tax
  const milk = await productBySku('DAI-001') // 120 at 5%
  const soap = await productBySku('HOU-001') // 150 at 10%
  const response = await checkout([
    { productId: soap.id, qty: 1 },
    { productId: bread.id, qty: 1 },
    { productId: milk.id, qty: 2 },
  ])

  expect(response.status).toBe(201)
  expect(response.body).toMatchObject({
    receiptId: expect.stringMatching(/^R-\d+$/),
    cashierName: 'Omar Nasser',
    subtotal: 430,
    tax: 27,
    total: 457,
    tenderType: 'CASH',
    tenderAmount: 1000,
    changeDue: 543,
  })
  // The lines stay in the order in which they were scanned.
  expect(response.body.items).toEqual([
    {
      productId: soap.id,
      name: 'Dish soap 750 ml',
      qty: 1,
      unitPrice: 150,
      lineTotal: 150,
      taxAmount: 15,
    },
    {
      productId: bread.id,
      name: 'Flat bread, 7 loaves',
      qty: 1,
      unitPrice: 40,
      lineTotal: 40,
      taxAmount: 0,
    },
    {
      productId: milk.id,
      name: 'Whole milk 1 L',
      qty: 2,
      unitPrice: 120,
      lineTotal: 240,
      taxAmount: 12,
    },
  ])
  expect((await productBySku('DAI-001')).currentStock).toBe(62)

  const ledger = await (await as('MANAGER')).get(`/inventory/${milk.id}/movements`)
  expect(ledger.body[0]).toMatchObject({
    type: 'SALE',
    quantityDelta: -2,
    balanceAfter: 62,
    referenceId: response.body.receiptId,
    note: null,
    userName: 'Omar Nasser',
  })
})

test('prices sent by the client are ignored', async () => {
  const milk = await productBySku('DAI-001')
  const item = { productId: milk.id, qty: 1, price: 1, unitPrice: 1 }
  expect((await checkout([item])).body.total).toBe(126)
})

test('when one product runs short, nothing of the sale is kept', async () => {
  const milk = await productBySku('DAI-001')
  const rings = await productBySku('BAK-002')
  const before = await sql('SELECT COUNT(*) FROM sales_receipts')
  const response = await checkout([
    { productId: milk.id, qty: 1 },
    { productId: rings.id, qty: 5 },
  ])
  expect(response.status).toBe(409)
  expect(response.body).toMatchObject({
    code: 'INSUFFICIENT_STOCK',
    details: { productId: rings.id, available: 4 },
  })
  expect((await productBySku('DAI-001')).currentStock).toBe(64)
  expect(await sql('SELECT COUNT(*) FROM sales_receipts')).toEqual(before)
})

test('too little cash is refused, a card needs no amount', async () => {
  const milk = await productBySku('DAI-001')
  const items = [{ productId: milk.id, qty: 1 }]
  const short = await checkout(items, { tenderAmount: 125.99 })
  expect([short.status, short.body.code]).toEqual([400, 'INSUFFICIENT_TENDER'])
  const card = await checkout(items, { tenderType: 'CARD', tenderAmount: 0 })
  expect(card.body).toMatchObject({ tenderAmount: 126, changeDue: 0 })
})

test('sending the same sale again returns the first receipt and sells once', async () => {
  const milk = await productBySku('DAI-001')
  const items = [{ productId: milk.id, qty: 1 }]
  const first = await checkout(items, {}, 'sale-1')
  const second = await checkout(items, {}, 'sale-1')
  expect(second.body).toEqual(first.body)
  expect((await productBySku('DAI-001')).currentStock).toBe(63)
})

test('the same sale sent twice at the same moment is also sold once', async () => {
  const milk = await productBySku('DAI-001')
  const send = () => checkout([{ productId: milk.id, qty: 1 }], {}, 'sale-2')
  const answers = await Promise.all([send(), send(), send(), send()])
  expect(new Set(answers.map((answer) => answer.body.receiptId)).size).toBe(1)
  expect((await productBySku('DAI-001')).currentStock).toBe(63)
})

test('twelve tills selling the last four units: four sales go through, stock ends at zero', async () => {
  const rings = await productBySku('BAK-002')
  const answers = await Promise.all(
    Array.from({ length: 12 }, () => checkout([{ productId: rings.id, qty: 1 }])),
  )
  const statuses = answers.map((answer) => answer.status)
  expect(statuses.filter((status) => status === 201)).toHaveLength(4)
  expect(statuses.filter((status) => status === 409)).toHaveLength(8)
  expect((await productBySku('BAK-002')).currentStock).toBe(0)
})

test('baskets with the same products in opposite order never block each other', async () => {
  const milk = await productBySku('DAI-001')
  const water = await productBySku('DRI-001')
  const [a, b] = [
    { productId: milk.id, qty: 1 },
    { productId: water.id, qty: 1 },
  ]
  const answers = await Promise.all(
    Array.from({ length: 30 }, (_, index) => checkout(index % 2 ? [a, b] : [b, a])),
  )
  expect(answers.every((answer) => answer.status === 201)).toBe(true)
})

test.each([
  [[]],
  [[{ productId: '1', qty: 0 }]],
  [[{ productId: '1', qty: -5 }]],
  [[{ productId: '1', qty: 1.5 }]],
])('refuses the basket %j', async (items) => {
  expect((await checkout(items)).status).toBe(400)
})
