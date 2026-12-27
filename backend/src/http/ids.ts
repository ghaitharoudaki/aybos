// Ids as people see them. Receipts, orders and delivery notes get a prefix, because they are
// printed and read aloud: R-12, PO-7, GRN-3.

import { notFound } from './ApiError.js'

export type IdPrefix = 'R' | 'PO' | 'GRN'

/** What Express hands over for a part of the address, such as :id. */
type AddressPart = string | string[] | undefined

export function withPrefix(prefix: IdPrefix, id: number): string {
  return `${prefix}-${id}`
}

/** Reads the number out of PO-7. Anything else cannot exist, so it is "not found". */
export function numberFrom(prefix: IdPrefix, publicId: AddressPart, what: string): number {
  return parseId(String(publicId).replace(`${prefix}-`, ''), what)
}

export function parseId(text: AddressPart, what: string): number {
  if (typeof text !== 'string' || !/^\d{1,15}$/.test(text)) throw notFound(what)
  return Number(text)
}
