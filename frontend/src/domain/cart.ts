// CartEngine: the open sale at the till (UC-05). Plain functions that take a cart and return a
// new one. They know nothing about the screen or the network.
//
// Prices here are only for display. Checkout sends product and quantity, never a price.

import type { Product } from '@/api/types'
import { minus, times } from './money'
import { saleTotals } from './tax'

export type ScannedProduct = Pick<
  Product,
  'id' | 'name' | 'sku' | 'barcode' | 'sellingPrice' | 'taxRate' | 'currentStock'
>

export interface CartLine {
  productId: string
  name: string
  sku: string
  barcode: string
  unitPrice: number
  /** In percent, for example 5. */
  taxRate: number
  qty: number
  /** Stock on hand when the product was last looked up. */
  available: number
}

export interface Cart {
  lines: CartLine[]
  /** The line that the keyboard shortcuts act on. */
  selectedId: string | null
}

export const emptyCart: Cart = { lines: [], selectedId: null }

/** Scanning a product that is already in the cart raises its quantity by one. */
export function addProduct(cart: Cart, product: ScannedProduct): Cart {
  const existingLine = cart.lines.find((line) => line.productId === product.id)
  const updatedLine: CartLine = {
    productId: product.id,
    name: product.name,
    sku: product.sku,
    barcode: product.barcode,
    unitPrice: product.sellingPrice,
    taxRate: product.taxRate,
    available: product.currentStock,
    qty: existingLine ? existingLine.qty + 1 : 1,
  }

  const lines = existingLine
    ? cart.lines.map((line) => (line === existingLine ? updatedLine : line))
    : [...cart.lines, updatedLine]

  return { lines, selectedId: product.id }
}

export function setQty(cart: Cart, productId: string, qty: number): Cart {
  if (qty <= 0) return removeLine(cart, productId)
  return updateLine(cart, productId, { qty })
}

/** After a removal the neighbouring line is selected, so the keyboard never loses its place. */
export function removeLine(cart: Cart, productId: string): Cart {
  const removedIndex = cart.lines.findIndex((line) => line.productId === productId)
  if (removedIndex === -1) return cart

  const lines = cart.lines.filter((line) => line.productId !== productId)
  const neighbourIndex = Math.min(removedIndex, lines.length - 1)
  return { lines, selectedId: lines[neighbourIndex]?.productId ?? null }
}

export function selectLine(cart: Cart, productId: string): Cart {
  return { ...cart, selectedId: productId }
}

export function moveSelection(cart: Cart, step: 1 | -1): Cart {
  const currentIndex = cart.lines.findIndex((line) => line.productId === cart.selectedId)
  const nextLine = cart.lines[currentIndex + step]
  return nextLine ? selectLine(cart, nextLine.productId) : cart
}

/** Used when the server says that another till has sold some of the stock meanwhile. */
export function refreshStock(cart: Cart, productId: string, available: number): Cart {
  return updateLine(cart, productId, { available })
}

export function lineTotal(line: CartLine): number {
  return times(line.unitPrice, line.qty)
}

export function cartTotals(cart: Cart) {
  const taxedLines = cart.lines.map((line) => ({
    lineTotal: lineTotal(line),
    taxRate: line.taxRate,
  }))
  const units = cart.lines.reduce((count, line) => count + line.qty, 0)
  return { ...saleTotals(taxedLines), units }
}

/** Returns null while the cash received does not cover the total. */
export function changeDue(total: number, amountReceived: number): number | null {
  const change = minus(amountReceived, total)
  return change < 0 ? null : change
}

function updateLine(cart: Cart, productId: string, changes: Partial<CartLine>): Cart {
  const lines = cart.lines.map((line) =>
    line.productId === productId ? { ...line, ...changes } : line,
  )
  return { ...cart, lines }
}
