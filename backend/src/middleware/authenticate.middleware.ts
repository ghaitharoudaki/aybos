// Finds out who sends a request. The token says who it claims to be. The database then says whether
// this person still works here and in which role.

import type { NextFunction, Request, Response } from 'express'
import type { Database } from '../database/database.js'
import { ApiError } from '../http/ApiError.js'
import type { JwtProvider } from '../modules/auth/JwtProvider.js'
import { UserRepository, type User } from '../modules/auth/UserRepository.js'

export function authenticate(database: Database, jwtProvider: JwtProvider) {
  const users = new UserRepository(database)

  return async (request: Request, response: Response, next: NextFunction) => {
    const token = request.headers.authorization?.replace(/^Bearer /, '')
    const claims = token ? jwtProvider.readToken(token) : null
    const user = claims ? await users.findById(claims.userId) : null

    if (!user || user.status !== 'ACTIVE') {
      throw new ApiError(401, 'UNAUTHENTICATED', 'Your session has ended. Sign in again.')
    }
    response.locals.user = user
    next()
  }
}

/** The signed-in user. Only for routes behind `authenticate`. */
export function currentUser(response: Response): User {
  return response.locals.user as User
}
