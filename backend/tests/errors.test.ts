import { withTransaction } from '../src/database/database.js'
import { as, testDatabase, withToken } from './testApi.js'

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

test('a request that is too big or malformed is the sender’s mistake, not a server error', async () => {
  const manager = await as('MANAGER')
  const tooBig = await manager.post('/categories').send({ name: 'x'.repeat(300_000) })
  expect(tooBig.status).toBe(413)
  expect((await manager.put('/products/%ZZ').send({})).status).toBe(400)
})

test('when the database drops the connection in the middle of a sale, the API keeps running', async () => {
  const breakConnection = withTransaction(testDatabase(), async (transaction) => {
    await transaction.query('SELECT pg_terminate_backend(pg_backend_pid())')
  })
  await expect(breakConnection).rejects.toThrow()
  expect((await withToken().get('/health')).status).toBe(200)
})
