// Money is sent and shown as a number with two decimals, but every calculation happens in whole
// cents. Computers store 0.1 inexactly, so 0.1 * 3 would otherwise give 0.30000000000000004.

const displayFormat = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatMoney(amount: number): string {
  return displayFormat.format(amount)
}

export function times(amount: number, quantity: number): number {
  return fromCents(toCents(amount) * quantity)
}

export function minus(amount: number, subtracted: number): number {
  return fromCents(toCents(amount) - toCents(subtracted))
}

export function sum(amounts: number[]): number {
  const cents = amounts.reduce((total, amount) => total + toCents(amount), 0)
  return fromCents(cents)
}

/** A tax rate of 5% is written as 0.05. */
export function addTax(subtotal: number, taxRate: number) {
  // The rate also becomes a whole number (0.05 -> 500) to keep the rounding exact.
  const wholeRate = Math.round(taxRate * 10_000)
  const taxInCents = Math.round((toCents(subtotal) * wholeRate) / 10_000)
  return {
    subtotal,
    tax: fromCents(taxInCents),
    total: fromCents(toCents(subtotal) + taxInCents),
  }
}

/** Reads an amount that a person typed. Returns null when it is not a usable amount. */
export function parseAmount(text: string): number | null {
  const withoutSeparators = toWesternDigits(text).replace(/[\s,]/g, '')
  const isAmount = /^\d+(\.\d{0,2})?$/.test(withoutSeparators)
  return isAmount ? Number(withoutSeparators) : null
}

/** Reads a whole number of units. Returns null for anything else. */
export function parseUnits(text: string): number | null {
  const digits = toWesternDigits(text).trim()
  const isWholeNumber = /^\d{1,6}$/.test(digits)
  return isWholeNumber ? Number(digits) : null
}

function toCents(amount: number): number {
  return Math.round(amount * 100)
}

function fromCents(cents: number): number {
  return cents / 100
}

/** Staff may type on an Arabic keyboard, so ٣٠٠ is understood as 300. */
function toWesternDigits(text: string): string {
  const arabicZero = '٠'.charCodeAt(0)
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - arabicZero))
    .replaceAll('٫', '.')
    .replaceAll('٬', ',')
}
