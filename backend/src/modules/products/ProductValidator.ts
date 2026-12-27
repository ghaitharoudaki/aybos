// The rules a product has to follow (FR-04).

import { ApiError, forbidden, invalid } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'

/** EAN-13 has 13 digits. UPC-A has 12 and is the same as EAN-13 with a leading zero. */
export function checkBarcode(barcode: string) {
  if (!/^\d{12,13}$/.test(barcode)) {
    throw invalid('barcode', 'A barcode has 12 or 13 digits.')
  }
  const digits = [...barcode.padStart(13, '0')].map(Number)
  const lastDigit = digits.pop()!

  // Digits are weighted 1, 3, 1, 3 ... The last digit rounds the sum up to a multiple of ten.
  const sum = digits.reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 1 : 3), 0)
  const expectedDigit = (10 - (sum % 10)) % 10
  if (lastDigit !== expectedDigit) {
    throw invalid(
      'barcode',
      `The last digit should be ${expectedDigit}. Check for a typing mistake.`,
    )
  }
}

/** Selling at a loss needs a manager who says so explicitly. Returns true for such a price. */
export function checkBelowCost(
  sellingPrice: number,
  costPrice: number,
  user: User,
  isConfirmed: boolean,
): boolean {
  const isBelowCost = sellingPrice < costPrice
  if (isBelowCost && !(user.role === 'MANAGER' && isConfirmed)) {
    throw new ApiError(
      409,
      'BELOW_COST',
      'The selling price is below cost. Only a manager can confirm this.',
    )
  }
  return isBelowCost
}

/** The tax rate decides what customers pay, so it follows the same rule as the price. */
export function checkTaxChange(newRate: number | undefined, currentRate: number, user: User) {
  const isChange = newRate !== undefined && newRate !== currentRate
  if (isChange && user.role !== 'MANAGER') {
    throw forbidden('Only a manager can change the tax rate.')
  }
}
