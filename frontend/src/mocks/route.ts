// Shared by all mock routes: who is asking, may they do this, and how errors are answered.
// It stands in for the backend's JWT check and RoleGuardMiddleware.

import { delay, http, HttpResponse } from 'msw'
import { config } from '@/config'
import { can, type Action } from '@/domain/permissions'
import { db, saveDb } from './db'
import type { StoredUser } from './seed'

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'

interface RequestInfo<Body> {
  user: StoredUser
  body: Body
  params: Record<string, string>
  query: URLSearchParams
  headers: Headers
}

/** Thrown inside a route to answer with an error instead of data. */
export class Refusal extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export function notFound(what: string): Refusal {
  return new Refusal(404, 'NOT_FOUND', `This ${what} no longer exists.`)
}

/** Defines one API route. `allowed` is the permission a signed-in user needs. */
export function route<Body = undefined>(
  method: Method,
  path: string,
  allowed: Action,
  answer: (request: RequestInfo<Body>) => unknown,
) {
  return http[method](`*${config.apiBase}${path}`, async ({ request, params }) => {
    await delay()
    try {
      const user = findSignedInUser(request)
      if (!can(user.role, allowed)) {
        throw new Refusal(403, 'FORBIDDEN', 'Your role does not allow this. Ask a manager.')
      }
      const hasBody = request.headers.get('Content-Type') === 'application/json'
      const result = answer({
        user,
        body: (hasBody ? await request.json() : undefined) as Body,
        params: params as Record<string, string>,
        query: new URL(request.url).searchParams,
        headers: request.headers,
      })
      saveDb()
      return HttpResponse.json(result as object)
    } catch (error) {
      return answerRefusal(error)
    }
  })
}

export function answerRefusal(error: unknown) {
  if (!(error instanceof Refusal)) throw error
  const { status, code, message, details } = error
  return HttpResponse.json({ code, message, details }, { status })
}

/** The mock token is only the user's id. The real one is a signed JWT. */
export function createToken(user: StoredUser): string {
  return `demo.${user.id}`
}

function findSignedInUser(request: Request): StoredUser {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '')
  const user = db.users.find((candidate) => createToken(candidate) === token)
  if (!user || user.status !== 'ACTIVE') {
    throw new Refusal(401, 'UNAUTHENTICATED', 'Your session has ended. Sign in again.')
  }
  return user
}
