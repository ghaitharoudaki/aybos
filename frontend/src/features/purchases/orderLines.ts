// The product lines of an order while it is being written. Everything is still text here, exactly
// as typed, and becomes numbers only when the order is saved.

import type { Product, PurchaseItem } from '@/api/types'
import { parseAmount, parseUnits, times, sum } from '@/domain/money'

export interface OrderLine {
  /** Only identifies the line on screen, it is never sent. */
  key: number
  productId: string
  qty: string
  unitCost: string
}

export interface LineProblems {
  productId?: string
  qty?: string
  unitCost?: string
}

let nextKey = 1

export function emptyLine(): OrderLine {
  return { key: nextKey++, productId: '', qty: '', unitCost: '' }
}

export function lineFromItem(item: PurchaseItem): OrderLine {
  const { productId, qty, unitCost } = item
  return { key: nextKey++, productId, qty: String(qty), unitCost: String(unitCost) }
}

/** Starts a line from a low-stock alert: enough to bring the shelf to twice the reorder level. */
export function lineForRestocking(product: Product): OrderLine {
  const suggestedQty = Math.max(1, product.reorderLevel * 2 - product.currentStock)
  return {
    key: nextKey++,
    productId: product.id,
    qty: String(suggestedQty),
    unitCost: String(product.costPrice),
  }
}

export function findLineProblems(line: OrderLine, allLines: OrderLine[]): LineProblems {
  const firstWithProduct = allLines.find((other) => other.productId === line.productId)
  const isRepeated = line.productId !== '' && firstWithProduct !== line
  const problems: LineProblems = {}

  if (!line.productId) problems.productId = 'Choose a product.'
  else if (isRepeated) problems.productId = 'This product is already in the order above.'
  if (!parseUnits(line.qty)) problems.qty = 'Enter a whole number.'
  if (!parseAmount(line.unitCost)) problems.unitCost = 'Enter a price.'
  return problems
}

export function hasProblems(lines: OrderLine[]): boolean {
  return lines.some((line) => Object.keys(findLineProblems(line, lines)).length > 0)
}

/** Null while the quantity or the price is not usable yet. */
export function lineCost(line: OrderLine): number | null {
  const qty = parseUnits(line.qty)
  const unitCost = parseAmount(line.unitCost)
  return qty === null || unitCost === null ? null : times(unitCost, qty)
}

export function totalCost(lines: OrderLine[]): number {
  return sum(lines.map((line) => lineCost(line) ?? 0))
}
