// Write-offs of damaged, expired or missing goods (UC-08).

import { withTransaction, type Database } from '../../database/database.js'
import { ApiError, notFound } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'
import { InventoryRepository } from './InventoryRepository.js'
import { StockMovementRepository, type WriteOffType } from './StockMovementRepository.js'

interface WriteOff {
  productId: number
  type: WriteOffType
  units: number
  note: string
}

export class InventoryAdjustmentService {
  constructor(private readonly database: Database) {}

  /** Returns the stock that is left. */
  writeOff({ productId, type, units, note }: WriteOff, user: User): Promise<number> {
    return withTransaction(this.database, async (transaction) => {
      const stock = await new InventoryRepository(transaction).lockStock([productId])
      const onHand = stock.get(productId)
      if (onHand === undefined) throw notFound('product')
      if (units > onHand) {
        throw new ApiError(
          409,
          'INSUFFICIENT_STOCK',
          `Cannot write off ${units} units. Total on hand is only ${onHand}.`,
          { productId: String(productId), available: onHand },
        )
      }

      await new StockMovementRepository(transaction).addWriteOff({
        productId,
        type,
        quantityDelta: -units,
        reason: note,
        userId: user.id,
      })
      return onHand - units
    })
  }
}
