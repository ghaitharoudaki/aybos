// The rules of purchase orders, as the real server applies them.

import { sum, times } from '@/domain/money'

/** Which statuses an order may move to next. Anything not listed is refused. */
const ALLOWED_MOVES = {
  DRAFT: ['PENDING'],
  PENDING: ['ISSUED', 'REJECTED'],
  ISSUED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  PARTIALLY_RECEIVED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
}

export const canMove = (from, to) => ALLOWED_MOVES[from].includes(to)

export const orderTotal = (items) => sum(items.map((item) => times(item.unitCost, item.qty)))

export const statusAfterReceiving = (items) =>
  items.every((item) => item.receivedQty >= item.qty) ? 'COMPLETED' : 'PARTIALLY_RECEIVED'
