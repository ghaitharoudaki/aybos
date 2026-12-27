/** An answer other than success. The message is written for the person at the screen. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message)
  }
}

export function notFound(what: string): ApiError {
  return new ApiError(404, 'NOT_FOUND', `This ${what} no longer exists.`)
}

export function invalid(field: string, message: string): ApiError {
  return new ApiError(400, 'VALIDATION', message, { field })
}

export function duplicate(field: string, message: string, existingName?: string): ApiError {
  return new ApiError(409, 'DUPLICATE', message, { field, ...(existingName && { existingName }) })
}

export function forbidden(message = 'Your role does not allow this. Ask a manager.'): ApiError {
  return new ApiError(403, 'FORBIDDEN', message)
}
