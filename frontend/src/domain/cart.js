// CartEngine: the open sale at the till (UC-05). Plain functions that take a cart and return a
// new one. They know nothing about the screen or the network.
//
// Prices here are only for display. Checkout sends product and quantity, never a price.

import { minus, times } from './money'
import { saleTotals } from './tax'

// A cart has lines, and selectedId names the line that the keyboard shortcuts act on.
export const emptyCart = { lines: [], selectedId: null }

/** Scanning a product that is already in the cart raises its quantity by one. */
export function addProduct(cart, product) {
  const existingLine = cart.lines.find((line) => line.productId === product.id)
  const updatedLine = {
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

export function setQty(cart, productId, qty) {
  if (qty <= 0) return removeLine(cart, productId)
  return updateLine(cart, productId, { qty })
}

/** After a removal the neighbouring line is selected, so the keyboard never loses its place. */
export function removeLine(cart, productId) {
  const removedIndex = cart.lines.findIndex((line) => line.productId === productId)
  if (removedIndex === -1) return cart

  const lines = cart.lines.filter((line) => line.productId !== productId)
  const neighbourIndex = Math.min(removedIndex, lines.length - 1)
  return { lines, selectedId: lines[neighbourIndex]?.productId ?? null }
}

export function selectLine(cart, productId) {
  return { ...cart, selectedId: productId }
}

export function moveSelection(cart, step) {
  const currentIndex = cart.lines.findIndex((line) => line.productId === cart.selectedId)
  const nextLine = cart.lines[currentIndex + step]
  return nextLine ? selectLine(cart, nextLine.productId) : cart
}

/** Used when the server says that another till has sold some of the stock meanwhile. */
export function refreshStock(cart, productId, available) {
  return updateLine(cart, productId, { available })
}

export function lineTotal(line) {
  return times(line.unitPrice, line.qty)
}

export function cartTotals(cart) {
  const taxedLines = cart.lines.map((line) => ({
    lineTotal: lineTotal(line),
    taxRate: line.taxRate,
  }))
  let units = 0
  for (const line of cart.lines) units += line.qty
  return { ...saleTotals(taxedLines), units }
}

/** Returns null while the cash received does not cover the total. */
export function changeDue(total, amountReceived) {
  const change = minus(amountReceived, total)
  return change < 0 ? null : change
}

function updateLine(cart, productId, changes) {
  const lines = cart.lines.map((line) =>
    line.productId === productId ? { ...line, ...changes } : line,
  )
  return { ...cart, lines }
}
