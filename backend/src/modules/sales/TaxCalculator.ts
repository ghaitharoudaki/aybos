// Every product has its own tax rate in percent. Tax is worked out and rounded on each line of a
// sale, and the totals are the sums of the lines. The till does exactly the same, so the cashier
// asks for the amount that is charged here.

export interface TaxableLine {
  unitPrice: number
  qty: number
  /** In percent, for example 5 for 5%. */
  taxRate: number
}

export function calculateLine({ unitPrice, qty, taxRate }: TaxableLine) {
  // Whole cents avoid the small errors of decimal numbers, such as 0.1 * 3 = 0.30000000000000004.
  const totalInCents = Math.round(unitPrice * 100) * qty
  const rateInHundredths = Math.round(taxRate * 100)
  const taxInCents = Math.round((totalInCents * rateInHundredths) / 10_000)
  return { lineTotal: totalInCents / 100, taxAmount: taxInCents / 100 }
}

export function calculateTotals(lines: { lineTotal: number; taxAmount: number }[]) {
  const subtotal = addMoney(lines.map((line) => line.lineTotal))
  const tax = addMoney(lines.map((line) => line.taxAmount))
  return { subtotal, tax, total: addMoney([subtotal, tax]) }
}

export function addMoney(amounts: number[]): number {
  const cents = amounts.reduce((sum, amount) => sum + Math.round(amount * 100), 0)
  return cents / 100
}
