import { as, sql } from './testApi.js'

test('low-stock alerts come with their level, the most urgent first', async () => {
  const { body } = await (await as('PURCHASING')).get('/alerts/low-stock')
  expect(body.map((alert: { sku: string; level: string }) => [alert.sku, alert.level])).toEqual([
    ['DAI-004', 'OUT_OF_STOCK'],
    ['PAN-006', 'OUT_OF_STOCK'],
    ['BAK-002', 'CRITICAL'],
    ['FRU-003', 'CRITICAL'],
    ['DRI-004', 'LOW'],
    ['DAI-002', 'LOW'],
  ])
  expect(body[3]).toMatchObject({
    productName: 'Bananas 1 kg',
    currentStock: 7,
    reorderLevel: 20,
    costPrice: 120,
  })
  expect(body[3].soldPerDay).toBeGreaterThan(1)
})

test('the daily report adds up and matches the receipts', async () => {
  const [day] = await sql<{ today: string }>('SELECT CURRENT_DATE AS today')
  const { body } = await (await as('MANAGER')).get(`/reports/daily?date=${day!.today}`)
  expect(body).toMatchObject({ date: day!.today, count: 5, revenue: 5618.25, tax: 288.25 })
  expect(body.cashTotal + body.cardTotal).toBeCloseTo(body.revenue, 2)
  expect(body.averageBasket).toBe(1123.65)
  expect(body.topProducts).toHaveLength(5)
  expect(body.topProducts[0]).toEqual({
    productId: expect.any(String),
    name: 'Olive oil 1 L',
    qty: 2,
    revenue: 1720,
  })
})

test('a day without sales is a report of zeros, a day that does not exist is refused', async () => {
  const manager = await as('MANAGER')
  expect((await manager.get('/reports/daily?date=2001-01-01')).body).toEqual({
    date: '2001-01-01',
    revenue: 0,
    cashTotal: 0,
    cardTotal: 0,
    tax: 0,
    count: 0,
    averageBasket: 0,
    topProducts: [],
  })
  expect((await manager.get('/reports/daily?date=2026-02-31')).status).toBe(400)
  expect((await manager.get('/reports/daily')).status).toBe(400)
})
