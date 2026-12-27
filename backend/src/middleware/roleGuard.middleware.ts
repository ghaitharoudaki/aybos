// RoleGuardMiddleware (FR-02): lets a request through only for the roles that may do this.

import type { NextFunction, Request, Response } from 'express'
import { forbidden } from '../http/ApiError.js'
import type { Role } from '../modules/auth/UserRepository.js'
import { currentUser } from './authenticate.middleware.js'

export function allowOnly(...roles: Role[]) {
  return (_request: Request, response: Response, next: NextFunction) => {
    if (!roles.includes(currentUser(response).role)) throw forbidden()
    next()
  }
}
