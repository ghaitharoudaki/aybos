// StockLedgerService: the one way stock may change. Every change also writes a ledger row.

import { db, newId } from './db'
import { notFound, Refusal } from './route'

export function findProduct(productId) {
  const product = db.products.find((candidate) => candidate.id === productId)
  if (!product) throw notFound('product')
  return product
}

export function refuseIfShort(product, wanted, message) {
  if (wanted > product.currentStock) {
    throw new Refusal(409, 'INSUFFICIENT_STOCK', message, {
      productId: product.id,
      available: product.currentStock,
    })
  }
}

export function changeStock(change) {
  const product = findProduct(change.productId)
  product.currentStock += change.quantityDelta
  db.movements.push({
    id: newId('move'),
    productId: product.id,
    type: change.type,
    quantityDelta: change.quantityDelta,
    balanceAfter: product.currentStock,
    referenceId: change.referenceId ?? null,
    note: change.note ?? null,
    userName: change.userName,
    createdAt: new Date().toISOString(),
  })
  return product
}
