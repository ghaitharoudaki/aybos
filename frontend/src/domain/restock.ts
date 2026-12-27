// When does a product run out, and what should happen next? This is plain arithmetic on recent
// sales. Forecasting demand is planned for a later stage of AYBOS and is not part of it.

import type { PurchaseOrder } from '@/api/types'

/** The part of a purchase order that matters for restocking. */
export type OrderOnItsWay = Pick<PurchaseOrder, 'id' | 'status' | 'expectedDate'> & {
  items: Pick<PurchaseOrder['items'][number], 'productId' | 'qty' | 'receivedQty'>[]
}

export type NextStep =
  | { kind: 'order'; units: number }
  | { kind: 'waiting'; units: number; order: OrderOnItsWay }
  | { kind: 'on-the-way'; units: number; order: OrderOnItsWay }

/** Whole days until the shelf is empty, or null when nothing was sold lately. */
export function daysLeft(stock: number, soldPerDay: number): number | null {
  if (stock <= 0) return 0
  return soldPerDay > 0 ? Math.floor(stock / soldPerDay) : null
}

export function daysLeftText(stock: number, soldPerDay: number): string {
  if (stock <= 0) return 'Out of stock'
  const days = daysLeft(stock, soldPerDay)
  if (days === null) return 'No recent sales'
  if (days === 0) return 'Less than a day left'
  return days === 1 ? '1 day left' : `${days} days left`
}

/** Enough to bring the shelf to twice its reorder level. */
export function suggestedOrder(reorderLevel: number, stock: number): number {
  return Math.max(1, reorderLevel * 2 - stock)
}

/** Checks the open orders first, so the same goods are not ordered twice. */
export function nextStep(
  productId: string,
  reorderLevel: number,
  stock: number,
  orders: OrderOnItsWay[],
): NextStep {
  for (const order of orders) {
    const units = unitsToCome(order, productId)
    if (units === 0) continue
    if (isOnTheWay(order)) return { kind: 'on-the-way', units, order }
    if (order.status === 'PENDING') return { kind: 'waiting', units, order }
  }
  return { kind: 'order', units: suggestedOrder(reorderLevel, stock) }
}

export function isOnTheWay(order: Pick<OrderOnItsWay, 'status'>): boolean {
  return order.status === 'ISSUED' || order.status === 'PARTIALLY_RECEIVED'
}

export function unitsToCome(order: OrderOnItsWay, productId: string): number {
  const item = order.items.find((candidate) => candidate.productId === productId)
  return item ? Math.max(0, item.qty - item.receivedQty) : 0
}
