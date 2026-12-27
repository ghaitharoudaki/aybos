// StockLedgerService: the one way stock may change. Every change also writes a ledger row.

import type { MovementType, Product } from '@/api/types'
import { db, newId } from './db'
import { notFound, Refusal } from './route'

interface StockChange {
  productId: string
  type: MovementType
  quantityDelta: number
  userName: string
  referenceId?: string
  note?: string
}

export function findProduct(productId: string): Product {
  const product = db.products.find((candidate) => candidate.id === productId)
  if (!product) throw notFound('product')
  return product
}

export function refuseIfShort(product: Product, wanted: number, message: string) {
  if (wanted > product.currentStock) {
    throw new Refusal(409, 'INSUFFICIENT_STOCK', message, {
      productId: product.id,
      available: product.currentStock,
    })
  }
}

export function changeStock(change: StockChange): Product {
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
