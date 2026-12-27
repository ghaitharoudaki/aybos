// Gives every test a running API on a fresh copy of the demo store.

import request from 'supertest'
import { createApp } from '../src/app.js'
import { createDatabase, type Database } from '../src/database/database.js'
import { JwtProvider } from '../src/modules/auth/JwtProvider.js'
import { onServer, TEMPLATE, urlOf } from './testDatabase.js'

export type Role = 'MANAGER' | 'CASHIER' | 'INVENTORY' | 'PURCHASING'

const JWT_SECRET = 'only-for-tests-only-for-tests-only-for-tests'
const databaseName = `aybos_test_${process.env.VITEST_POOL_ID ?? 1}`

let database: Database
let app: ReturnType<typeof createApp>

beforeEach(async () => {
  await onServer(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`)
  await onServer(`CREATE DATABASE ${databaseName} TEMPLATE ${TEMPLATE}`)
  database = createDatabase(urlOf(databaseName), 'UTC')
  app = createApp({ database, jwtSecret: JWT_SECRET })
})

afterEach(async () => {
  await database.end()
  await onServer(`DROP DATABASE IF EXISTS ${databaseName} WITH (FORCE)`)
})

export const testDatabase = () => database

export const jwt = new JwtProvider(JWT_SECRET)

/** Direct access to the database, to look behind the API. */
export async function sql<Row = Record<string, unknown>>(text: string, values: unknown[] = []) {
  const result = await database.query(text, values)
  return result.rows as Row[]
}

/** Sends requests with the token of the demo employee who has this role. */
export async function as(role: Role) {
  const [user] = await sql<{ user_id: number; username: string }>(
    `SELECT user_id, username FROM users WHERE role = $1 AND status = 'ACTIVE'`,
    [role],
  )
  const token = jwt.createToken({ userId: user!.user_id, username: user!.username, role })
  return withToken(token)
}

export function withToken(token?: string) {
  const send = (method: 'get' | 'post' | 'put' | 'patch' | 'delete') => (path: string) => {
    const call = request(app)[method](`/api/v1${path}`)
    return token ? call.set('Authorization', `Bearer ${token}`) : call
  }
  return {
    get: send('get'),
    post: send('post'),
    put: send('put'),
    patch: send('patch'),
    delete: send('delete'),
  }
}

export interface ProductRow {
  id: string
  name: string
  barcode: string
  categoryId: string
  sellingPrice: number
  currentStock: number
}

export async function productBySku(sku: string): Promise<ProductRow> {
  const response = await (await as('MANAGER')).get(`/products?code=${sku}`)
  return response.body[0]
}
