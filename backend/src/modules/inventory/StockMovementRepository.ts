import type { Queryable } from '../../database/database.js'

export type WriteOffType = 'DAMAGE' | 'EXPIRY' | 'ADJUSTMENT'
export type MovementType = WriteOffType | 'SALE' | 'PURCHASE_RECEIPT'

export interface StockMovement {
  id: number
  productId: number
  type: MovementType
  quantityDelta: number
  balanceAfter: number
  receiptId: number | null
  grnId: number | null
  reason: string | null
  userName: string
  createdAt: Date
}

interface NewWriteOff {
  productId: number
  type: WriteOffType
  quantityDelta: number
  reason: string
  userId: number
}

export class StockMovementRepository {
  constructor(private readonly db: Queryable) {}

  /** The newest entry first. The balance is added up from the first entry on. */
  async findByProduct(productId: number): Promise<StockMovement[]> {
    const { rows } = await this.db.query(
      `SELECT movement_id AS id,
              product_id AS "productId",
              movement_type AS type,
              quantity_delta AS "quantityDelta",
              SUM(quantity_delta) OVER (ORDER BY stock_movement_log.created_at, movement_id)
                AS "balanceAfter",
              receipt_id AS "receiptId",
              grn_id AS "grnId",
              reason,
              users.full_name AS "userName",
              stock_movement_log.created_at::timestamptz AS "createdAt"
       FROM stock_movement_log
       JOIN users ON users.user_id = stock_movement_log.user_id
       WHERE product_id = $1
       ORDER BY stock_movement_log.created_at DESC, movement_id DESC`,
      [productId],
    )
    return rows
  }

  /** The database then changes the stock by itself, in the trigger trg_update_inventory. */
  async addWriteOff({ productId, type, quantityDelta, reason, userId }: NewWriteOff) {
    await this.db.query(
      `INSERT INTO stock_movement_log (product_id, movement_type, quantity_delta, reason, user_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [productId, type, quantityDelta, reason, userId],
    )
  }
}
