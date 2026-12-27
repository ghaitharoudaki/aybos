// The product lines of an order while it is being written. Everything is still text here, exactly
// as typed, and becomes numbers only when the order is saved.

import { parseAmount, parseUnits, sum, times } from '@/domain/money'
import { suggestedOrder } from '@/domain/restock'

// The key only identifies a line on screen. It is never sent.
let nextKey = 1

export function emptyLine() {
  return { key: nextKey++, productId: '', qty: '', unitCost: '' }
}

export function lineFromItem(item) {
  const { productId, qty, unitCost } = item
  return { key: nextKey++, productId, qty: String(qty), unitCost: String(unitCost) }
}

/** Starts a line for a product that ran low. */
export function lineForRestocking(product) {
  return {
    key: nextKey++,
    productId: product.id,
    qty: String(suggestedOrder(product.reorderLevel, product.currentStock)),
    unitCost: String(product.costPrice),
  }
}

export function findLineProblems(line, allLines) {
  const firstWithProduct = allLines.find((other) => other.productId === line.productId)
  const isRepeated = line.productId !== '' && firstWithProduct !== line
  const problems = {}

  if (!line.productId) problems.productId = 'Choose a product.'
  else if (isRepeated) problems.productId = 'This product is already in the order above.'
  if (!parseUnits(line.qty)) problems.qty = 'Enter a whole number.'
  if (!parseAmount(line.unitCost)) problems.unitCost = 'Enter a price.'
  return problems
}

export function hasProblems(lines) {
  return lines.some((line) => Object.keys(findLineProblems(line, lines)).length > 0)
}

/** Null while the quantity or the price is not usable yet. */
export function lineCost(line) {
  const qty = parseUnits(line.qty)
  const unitCost = parseAmount(line.unitCost)
  return qty === null || unitCost === null ? null : times(unitCost, qty)
}

export function totalCost(lines) {
  return sum(lines.map((line) => lineCost(line) ?? 0))
}
