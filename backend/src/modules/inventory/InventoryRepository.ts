import type { Queryable } from '../../database/database.js'

export class InventoryRepository {
  constructor(private readonly db: Queryable) {}

  /**
   * Locks the stock of these products until the transaction ends and returns it. The products are
   * always locked in the same order. Otherwise two tills with the same products could each wait for
   * the other one forever.
   */
  async lockStock(productIds: number[]): Promise<Map<number, number>> {
    const { rows } = await this.db.query(
      `SELECT product_id, current_stock
       FROM inventory
       WHERE product_id = ANY($1::bigint[])
       ORDER BY product_id
       FOR UPDATE`,
      [productIds],
    )
    return new Map(rows.map((row) => [row.product_id, row.current_stock]))
  }
}
