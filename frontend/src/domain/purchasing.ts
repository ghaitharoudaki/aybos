// Purchase order rules (UC-10 and UC-11): the status lifecycle, totals and receiving.

import type { PurchaseStatus } from '@/api/types'
import { sum, times } from './money'

/** Which statuses an order may move to next. Anything not listed is refused. */
const ALLOWED_MOVES: Record<PurchaseStatus, PurchaseStatus[]> = {
  DRAFT: ['PENDING'],
  PENDING: ['ISSUED', 'REJECTED'],
  ISSUED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  PARTIALLY_RECEIVED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
}

export const canMove = (from: PurchaseStatus, to: PurchaseStatus) =>
  ALLOWED_MOVES[from].includes(to)

export const canReceive = (status: PurchaseStatus) => canMove(status, 'COMPLETED')

export const orderTotal = (items: { qty: number; unitCost: number }[]) =>
  sum(items.map((item) => times(item.unitCost, item.qty)))

/** More than 10% above the ordered quantity needs a manager. */
export const overDelivered = (ordered: number, received: number) => {
  // Written as whole numbers (received / ordered > 1.1) to avoid rounding surprises.
  return received * 10 > ordered * 11
}

export const statusAfterReceiving = (
  items: { qty: number; receivedQty: number }[],
): PurchaseStatus =>
  items.every((item) => item.receivedQty >= item.qty) ? 'COMPLETED' : 'PARTIALLY_RECEIVED'
