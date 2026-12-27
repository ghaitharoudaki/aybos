import { as, withToken } from './testApi.js'

test('the health check needs no login and reports the database', async () => {
  const response = await withToken().get('/health')
  expect(response.body).toEqual({ status: 'UP', database: 'CONNECTED' })
})

test('an unknown address and broken JSON get a readable answer', async () => {
  const manager = await as('MANAGER')
  expect((await manager.get('/nothing')).body.code).toBe('NOT_FOUND')
  const broken = await manager
    .post('/categories')
    .set('Content-Type', 'application/json')
    .send('{"name": ')
  expect([broken.status, broken.body.code]).toEqual([400, 'VALIDATION'])
})

test('text that looks like SQL is only text', async () => {
  const cashier = await as('CASHIER')
  const code = encodeURIComponent(`' OR '1'='1`)
  expect((await cashier.get(`/products?code=${code}`)).body).toEqual([])
})
