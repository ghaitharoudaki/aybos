// Module 1: sign-in and user accounts (UC-01, UC-02).

import { delay, http, HttpResponse } from 'msw'
import type { SessionUser, User, UserInput } from '@/api/types'
import { config } from '@/config'
import { db, newId } from '../db'
import { answerRefusal, createToken, notFound, Refusal, route } from '../route'
import type { StoredUser } from '../seed'

function toPublicUser({ id, username, fullName, role, status }: StoredUser): User {
  return { id, username, fullName, role, status }
}

function signIn(username: string, password: string): { token: string; user: SessionUser } {
  const user = db.users.find((candidate) => candidate.username === username.trim().toLowerCase())
  if (!user || user.password !== password) {
    throw new Refusal(401, 'INVALID_CREDENTIALS', 'Invalid username or password.')
  }
  if (user.status !== 'ACTIVE') {
    throw new Refusal(403, 'ACCOUNT_INACTIVE', 'This account is inactive. Contact a manager.')
  }
  const { id, fullName, role } = user
  return { token: createToken(user), user: { id, username: user.username, fullName, role } }
}

function refuseIfLastManager(user: StoredUser, changes: Partial<User>) {
  const activeManagers = db.users.filter(
    (candidate) => candidate.role === 'MANAGER' && candidate.status === 'ACTIVE',
  )
  const isLastManager = activeManagers.length === 1 && activeManagers[0] === user
  const losesRole = changes.role !== undefined && changes.role !== 'MANAGER'
  if (isLastManager && (losesRole || changes.status === 'INACTIVE')) {
    throw new Refusal(
      409,
      'LAST_MANAGER',
      'This is the only active manager. Make someone else a manager first.',
    )
  }
}

export const userRoutes = [
  http.post(`*${config.apiBase}/auth/login`, async ({ request }) => {
    await delay()
    try {
      const { username, password } = (await request.json()) as Record<string, string>
      return HttpResponse.json(signIn(username ?? '', password ?? ''))
    } catch (error) {
      return answerRefusal(error)
    }
  }),

  route('get', '/users', 'user.manage', () => db.users.map(toPublicUser)),

  route<UserInput>('post', '/users', 'user.manage', ({ body }) => {
    const username = body.username.trim().toLowerCase()
    if (db.users.some((user) => user.username === username)) {
      throw new Refusal(409, 'DUPLICATE', 'Username already taken. Please choose another.', {
        field: 'username',
      })
    }
    const user: StoredUser = { ...body, username, id: newId('user'), status: 'ACTIVE' }
    db.users.push(user)
    return toPublicUser(user)
  }),

  route<Partial<StoredUser>>('patch', '/users/:id', 'user.manage', ({ params, body }) => {
    const user = db.users.find((candidate) => candidate.id === params.id)
    if (!user) throw notFound('user')
    refuseIfLastManager(user, body)
    Object.assign(user, body)
    return toPublicUser(user)
  }),
]
