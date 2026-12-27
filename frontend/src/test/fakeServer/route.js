// Shared by all routes: who is asking, may they do this, and how errors are answered.
// It stands in for the backend's JWT check and RoleGuardMiddleware.

import { delay, http, HttpResponse } from 'msw'
import { can } from '@/domain/permissions'
import { db } from './db'

/** Thrown inside a route to answer with an error instead of data. */
export class Refusal extends Error {
  constructor(status, code, message, details) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function notFound(what) {
  return new Refusal(404, 'NOT_FOUND', `This ${what} no longer exists.`)
}

/** Defines one API route. `allowed` is the permission a signed-in user needs. */
export function route(method, path, allowed, answer) {
  return http[method](`*/api/v1${path}`, async ({ request, params }) => {
    await delay()
    try {
      const user = findSignedInUser(request)
      if (allowed !== 'everyone' && !can(user.role, allowed)) {
        throw new Refusal(403, 'FORBIDDEN', 'Your role does not allow this. Ask a manager.')
      }
      const hasBody = request.headers.get('Content-Type') === 'application/json'
      const result = answer({
        user,
        body: hasBody ? await request.json() : undefined,
        params: params,
        query: new URL(request.url).searchParams,
        headers: request.headers,
      })
      return HttpResponse.json(result)
    } catch (error) {
      return answerRefusal(error)
    }
  })
}

export function answerRefusal(error) {
  if (!(error instanceof Refusal)) throw error
  const { status, code, message, details } = error
  return HttpResponse.json({ code, message, details }, { status })
}

/** The token here is only the user's id. The real one is a signed JWT. */
export function createToken(user) {
  return `demo.${user.id}`
}

function findSignedInUser(request) {
  const token = request.headers.get('Authorization')?.replace('Bearer ', '')
  const user = db.users.find((candidate) => createToken(candidate) === token)
  if (!user || user.status !== 'ACTIVE') {
    throw new Refusal(401, 'UNAUTHENTICATED', 'Your session has ended. Sign in again.')
  }
  return user
}
