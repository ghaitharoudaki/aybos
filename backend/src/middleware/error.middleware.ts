// The last stop for every error. Expected ones become a clear answer. Unexpected ones are written to
// the log, and the user only learns that something went wrong, never the technical details.

import type { NextFunction, Request, Response } from 'express'
import { ApiError } from '../http/ApiError.js'

export function answerErrors(
  error: unknown,
  _request: Request,
  response: Response,
  // Express recognises an error handler by its four parameters.
  _next: NextFunction,
) {
  const answer = toApiError(error)
  const { status, code, message, details } = answer
  if (status >= 500) console.error(error)
  response.status(status).json({ code, message, details })
}

function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  // Express marks requests it cannot read with a 4xx status: broken JSON, too big, bad address.
  if (error instanceof Error && 'status' in error && Number(error.status) < 500) {
    return new ApiError(Number(error.status), 'VALIDATION', 'The request could not be read.')
  }
  return new ApiError(
    500,
    'INTERNAL_ERROR',
    'Something went wrong on the server. Nothing was saved. Try again in a moment.',
  )
}
