// Checking a delivery against its order (UC-11). The delivery note, the order, the ledger and the
// stock change together or not at all.

import { withTransaction, type Database } from '../../database/database.js'
import { ApiError, invalid, notFound } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'
import { InventoryRepository } from '../inventory/InventoryRepository.js'
import { PurchaseOrderRepository, type OrderItem } from './PurchaseOrderRepository.js'
import { checkMove, statusAfterReceiving } from './PurchaseOrderStateMachine.js'

export interface DeliveredItem {
  productId: number
  receivedQty: number
}

export class GoodsReceivingService {
  constructor(private readonly database: Database) {}

  async receive(
    orderId: number,
    delivered: DeliveredItem[],
    hasSignOff: boolean,
    user: User,
  ): Promise<void> {
    if (delivered.every((item) => item.receivedQty === 0)) {
      throw invalid('items', 'Nothing arrived, so there is nothing to record.')
    }

    await withTransaction(this.database, async (transaction) => {
      const orders = new PurchaseOrderRepository(transaction)
      if (!(await orders.lock(orderId))) throw notFound('purchase order')
      const order = (await orders.findById(orderId))!
      checkMove(order.status, 'COMPLETED')

      const itemsAfter = addDelivery(order.items, delivered)
      const isOverDelivered = itemsAfter.some(isMoreThanTenPercentOver)
      const isSignedOff = user.role === 'MANAGER' && hasSignOff
      if (isOverDelivered && !isSignedOff) {
        throw new ApiError(
          403,
          'MANAGER_SIGN_OFF_REQUIRED',
          'The delivery is more than 10% over the order. A manager must sign off.',
        )
      }

      // The stock is locked in the same order as at checkout, so the two never block each other.
      const arrived = delivered
        .filter((item) => item.receivedQty > 0)
        .toSorted((a, b) => a.productId - b.productId)
      await new InventoryRepository(transaction).lockStock(arrived.map((item) => item.productId))

      const noteId = await orders.createGoodsReceivedNote(
        orderId,
        user.id,
        isOverDelivered ? user.id : null,
      )
      for (const { productId, receivedQty } of arrived) {
        const orderItem = order.items.find((item) => item.productId === productId)!
        await orders.receiveItem(noteId, orderItem.itemId, receivedQty)
      }
      await orders.setStatus(orderId, statusAfterReceiving(itemsAfter))
    })
  }
}

/** The order lines as they will be once this delivery is counted. */
function addDelivery(orderItems: OrderItem[], delivered: DeliveredItem[]): OrderItem[] {
  const isUnknown = delivered.some(
    ({ productId }) => !orderItems.some((item) => item.productId === productId),
  )
  if (isUnknown) throw invalid('items', 'This delivery contains a product that was not ordered.')

  return orderItems.map((item) => {
    const arrived = delivered.find(({ productId }) => productId === item.productId)
    return { ...item, receivedQty: item.receivedQty + (arrived?.receivedQty ?? 0) }
  })
}

function isMoreThanTenPercentOver({ qty, receivedQty }: OrderItem): boolean {
  // Whole numbers (received / ordered > 1.10) avoid rounding surprises.
  return receivedQty * 10 > qty * 11
}
