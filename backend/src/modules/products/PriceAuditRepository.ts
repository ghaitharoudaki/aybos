import type { Queryable } from '../../database/database.js'

interface PriceChange {
  productId: number
  oldPrice: number
  newPrice: number
  isBelowCost: boolean
  changedBy: number
}

/** Remembers who changed a price, and who allowed a price below cost. */
export class PriceAuditRepository {
  constructor(private readonly db: Queryable) {}

  async record(change: PriceChange) {
    await this.db.query(
      `INSERT INTO price_audit_log
         (product_id, old_price, new_price, below_cost_override, changed_by)
       VALUES ($1, $2, $3, $4, $5)`,
      [change.productId, change.oldPrice, change.newPrice, change.isBelowCost, change.changedBy],
    )
  }
}
