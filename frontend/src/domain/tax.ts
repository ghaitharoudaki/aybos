// TaxCalculator: every product has its own tax rate in percent, for example 5 for 5%.
//
// Tax is worked out and rounded on each line of a sale, because that is how the receipt stores it.
// Rounding only the total could differ by a cent from what the server charges.

import { sum } from './money'

export interface TaxedLine {
  /** Price times quantity, before tax. */
  lineTotal: number
  taxRate: number
}

export function taxOn(amount: number, taxRate: number): number {
  // Whole numbers keep the rounding exact: 5% becomes 500 hundredths of a percent.
  const amountInCents = Math.round(amount * 100)
  const wholeRate = Math.round(taxRate * 100)
  const taxInCents = Math.round((amountInCents * wholeRate) / 10_000)
  return taxInCents / 100
}

export function saleTotals(lines: TaxedLine[]) {
  const subtotal = sum(lines.map((line) => line.lineTotal))
  const tax = sum(lines.map((line) => taxOn(line.lineTotal, line.taxRate)))
  return { subtotal, tax, total: sum([subtotal, tax]) }
}
