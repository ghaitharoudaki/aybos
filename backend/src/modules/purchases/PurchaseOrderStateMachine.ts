// The life of a purchase order (UC-10):
//
//   DRAFT -> PENDING -> ISSUED -> PARTIALLY_RECEIVED -> COMPLETED
//                   \-> REJECTED

import { ApiError } from '../../http/ApiError.js'

export type OrderStatus =
  'DRAFT' | 'PENDING' | 'ISSUED' | 'PARTIALLY_RECEIVED' | 'COMPLETED' | 'REJECTED'

const ALLOWED_MOVES: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ['PENDING'],
  PENDING: ['ISSUED', 'REJECTED'],
  ISSUED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  PARTIALLY_RECEIVED: ['PARTIALLY_RECEIVED', 'COMPLETED'],
  COMPLETED: [],
  REJECTED: [],
}

export function checkMove(from: OrderStatus, to: OrderStatus) {
  if (!ALLOWED_MOVES[from].includes(to)) {
    throw new ApiError(
      409,
      'INVALID_STATE',
      'Someone else has already changed this order. Reload to see where it stands.',
      { status: from },
    )
  }
}

/** An order is complete only when every product has arrived in full. */
export function statusAfterReceiving(items: { qty: number; receivedQty: number }[]): OrderStatus {
  const isComplete = items.every((item) => item.receivedQty >= item.qty)
  return isComplete ? 'COMPLETED' : 'PARTIALLY_RECEIVED'
}
