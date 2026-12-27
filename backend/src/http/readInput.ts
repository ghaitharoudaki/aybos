// Checks what a request contains before anything is done with it.

import { z } from 'zod'
import { ApiError } from './ApiError.js'

/** Returns the checked input, or answers 400 and names the first wrong field. */
export function readInput<Schema extends z.ZodType>(
  schema: Schema,
  input: unknown,
): z.output<Schema> {
  const result = schema.safeParse(input ?? {})
  if (result.success) return result.data

  const problem = result.error.issues[0]!
  const field = problem.path[0]
  throw new ApiError(
    400,
    'VALIDATION',
    problem.message,
    field ? { field: String(field) } : undefined,
  )
}

// Building blocks for the inputs of all modules.

export const requiredText = (message: string, maxLength = 120) =>
  z.string({ error: message }).trim().min(1, message).max(maxLength, 'This text is too long.')

/** An amount of money: not negative, and never more precise than two decimals. */
export const money = (message: string) =>
  z
    .number({ error: message })
    .min(0, message)
    .max(99_999_999, message)
    .refine(hasTwoDecimals, message)

export const wholeNumber = (message: string, smallest: number, largest = 1_000_000) =>
  z.number({ error: message }).int(message).min(smallest, message).max(largest, message)

/** Ids travel as text and are numbers in the database. */
export const id = (message: string) =>
  z
    .string({ error: message })
    .regex(/^\d{1,15}$/, message)
    .transform(Number)

/** A day such as 2026-03-14 that really exists. */
export const day = (message: string) => z.iso.date({ error: message })

function hasTwoDecimals(amount: number): boolean {
  return Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-6
}
