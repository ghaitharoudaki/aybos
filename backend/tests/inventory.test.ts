import { as, productBySku } from './testApi.js'

const adjust = async (changes: object) => {
  const milk = await productBySku('DAI-001')
  const input = {
    productId: milk.id,
    type: 'DAMAGE',
    quantityDelta: -4,
    note: 'Leaking',
    ...changes,
  }
  return (await as('INVENTORY')).post('/inventory/adjust').send(input)
}

test('a write-off lowers the stock and is written to the ledger with its note', async () => {
  const response = await adjust({})
  expect(response.body).toEqual({ newBalance: 60 })
  const milk = await productBySku('DAI-001')
  const ledger = await (await as('INVENTORY')).get(`/inventory/${milk.id}/movements`)
  expect(ledger.body[0]).toMatchObject({
    type: 'DAMAGE',
    quantityDelta: -4,
    balanceAfter: 60,
    referenceId: null,
    note: 'Leaking',
    userName: 'Lina Khoury',
  })
})

test('a write-off cannot take more than is on hand', async () => {
  const response = await adjust({ quantityDelta: -65 })
  expect([response.status, response.body.code, response.body.details.available]).toEqual([
    409,
    'INSUFFICIENT_STOCK',
    64,
  ])
  expect(response.body.message).toBe('Cannot write off 65 units. Total on hand is only 64.')
})

test.each([
  ['note', { note: ' ' }],
  ['type', { type: 'SALE' }],
  ['quantityDelta', { quantityDelta: 5 }],
])('a write-off with a wrong %s is refused', async (field, change) => {
  const response = await adjust(change)
  expect([response.status, response.body.details.field]).toEqual([400, field])
})

test('every ledger ends at the stock on hand, newest entry first', async () => {
  const manager = await as('MANAGER')
  for (const product of (await manager.get('/products')).body.slice(0, 5)) {
    const { body } = await manager.get(`/inventory/${product.id}/movements`)
    expect(body[0]?.balanceAfter ?? 0).toBe(product.currentStock)
    const times = body.map((entry: { createdAt: string }) => entry.createdAt)
    expect(times).toEqual([...times].sort().reverse())
  }
})
