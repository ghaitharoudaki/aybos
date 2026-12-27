import { as, jwt, sql, withToken } from './testApi.js'

const login = (username: string, password: string) =>
  withToken().post('/auth/login').send({ username, password })

test('a correct login returns a token that works', async () => {
  const response = await login(' Manager ', 'demo1234')
  expect(response.status).toBe(200)
  expect(response.body.user).toEqual({
    id: expect.any(String),
    username: 'manager',
    fullName: 'Rana Haddad',
    role: 'MANAGER',
  })
  expect((await withToken(response.body.token).get('/users')).status).toBe(200)
})

test('a wrong password and an unknown user get the same answer', async () => {
  const wrongPassword = await login('manager', 'nope')
  const unknownUser = await login('nobody', 'nope')
  expect(wrongPassword.status).toBe(401)
  expect(wrongPassword.body.code).toBe('INVALID_CREDENTIALS')
  expect(unknownUser.body).toEqual(wrongPassword.body)
})

test('an inactive account cannot sign in', async () => {
  const response = await login('former', 'demo1234')
  expect([response.status, response.body.code]).toEqual([403, 'ACCOUNT_INACTIVE'])
})

test('five wrong passwords lock the account for a while, a correct login resets the count', async () => {
  for (let attempt = 1; attempt <= 4; attempt++) await login('cashier', 'wrong')
  expect((await login('cashier', 'demo1234')).status).toBe(200)

  for (let attempt = 1; attempt <= 5; attempt++) await login('cashier', 'wrong')
  const locked = await login('cashier', 'demo1234')
  expect([locked.status, locked.body.code]).toEqual([403, 'ACCOUNT_LOCKED'])

  await sql(`UPDATE users SET locked_until = LOCALTIMESTAMP - INTERVAL '1 minute'`)
  expect((await login('cashier', 'demo1234')).status).toBe(200)
}, 20_000)

test('requests need a valid token of an active user', async () => {
  expect((await withToken().get('/products')).status).toBe(401)
  expect((await withToken('nonsense').get('/products')).body.code).toBe('UNAUTHENTICATED')

  const manager = await as('MANAGER')
  await sql(`UPDATE users SET status = 'INACTIVE' WHERE username = 'manager'`)
  expect((await manager.get('/products')).status).toBe(401)
})

test('the role comes from the database, so a forged or outdated role does not help', async () => {
  const [cashier] = await sql<{ user_id: number }>(
    `SELECT user_id FROM users WHERE username = 'cashier'`,
  )
  const outdated = jwt.createToken({
    userId: cashier!.user_id,
    username: 'cashier',
    role: 'MANAGER',
  })
  expect((await withToken(outdated).get('/users')).status).toBe(403)
})

test.each([
  ['CASHIER', '/products'],
  ['CASHIER', '/users'],
  ['CASHIER', '/reports/daily?date=2026-01-01'],
  ['INVENTORY', '/suppliers'],
  ['INVENTORY', '/reports/daily?date=2026-01-01'],
  ['PURCHASING', '/users'],
  ['PURCHASING', '/inventory/1/movements'],
] as const)('%s may not open %s', async (role, path) => {
  const response = await (await as(role)).get(path)
  expect([response.status, response.body.code]).toEqual([403, 'FORBIDDEN'])
})

describe('user accounts', () => {
  const tala = {
    fullName: 'Tala Rahme',
    username: 'Tala',
    password: 'welcome2026',
    role: 'CASHIER',
  }

  test('a manager adds a user, who can sign in. The password is stored as a BCrypt hash', async () => {
    const created = await (await as('MANAGER')).post('/users').send(tala)
    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({ username: 'tala', role: 'CASHIER', status: 'ACTIVE' })
    expect(JSON.stringify(created.body)).not.toContain('password')
    expect((await login('tala', 'welcome2026')).status).toBe(200)

    const [row] = await sql<{ password_hash: string }>(
      `SELECT password_hash FROM users WHERE username = 'tala'`,
    )
    expect(row!.password_hash).toMatch(/^\$2[aby]\$12\$/)
  })

  test('a taken username and a weak password are refused at the right field', async () => {
    const manager = await as('MANAGER')
    const taken = await manager.post('/users').send({ ...tala, username: 'cashier' })
    expect([taken.status, taken.body.code, taken.body.details]).toEqual([
      409,
      'DUPLICATE',
      { field: 'username' },
    ])
    const weak = await manager.post('/users').send({ ...tala, password: 'short' })
    expect([weak.status, weak.body.details.field]).toEqual([400, 'password'])
  })

  test('the last active manager keeps the role', async () => {
    const manager = await as('MANAGER')
    const users = (await manager.get('/users')).body as { id: string; username: string }[]
    const me = users.find((user) => user.username === 'manager')!
    for (const change of [{ role: 'CASHIER' }, { status: 'INACTIVE' }]) {
      const response = await manager.patch(`/users/${me.id}`).send(change)
      expect([response.status, response.body.code]).toEqual([409, 'LAST_MANAGER'])
    }
    expect((await manager.patch(`/users/${me.id}`).send({ fullName: 'Rana H.' })).status).toBe(200)
  })
})
