// Low-stock alerts (UC-12): out of stock, critical (half the reorder level or less) and low.

import type { Database } from '../../database/database.js'

export interface StockAlert {
  productId: number
  productName: string
  sku: string
  currentStock: number
  reorderLevel: number
  costPrice: number
  level: 'OUT_OF_STOCK' | 'CRITICAL' | 'LOW'
  soldPerDay: number
}

export class AlertService {
  constructor(private readonly database: Database) {}

  /** The most urgent products first, and within a level the emptiest shelf first. */
  async findLowStock(): Promise<StockAlert[]> {
    const { rows } = await this.database.query(
      `SELECT products.product_id AS "productId",
              products.name AS "productName",
              products.sku,
              inventory.current_stock AS "currentStock",
              products.reorder_level AS "reorderLevel",
              products.cost_price AS "costPrice",
              CASE
                WHEN inventory.current_stock = 0 THEN 'OUT_OF_STOCK'
                WHEN inventory.current_stock <= products.reorder_level / 2.0 THEN 'CRITICAL'
                ELSE 'LOW'
              END AS level,
              -- Four whole weeks, so that busy and quiet weekdays count equally.
              (SELECT ROUND(COALESCE(-SUM(quantity_delta), 0) / 28.0, 1)
               FROM stock_movement_log
               WHERE product_id = products.product_id
                 AND movement_type = 'SALE'
                 AND created_at > LOCALTIMESTAMP - INTERVAL '28 days') AS "soldPerDay"
       FROM products
       JOIN inventory ON inventory.product_id = products.product_id
       WHERE products.is_active
         AND (inventory.current_stock = 0 OR inventory.current_stock <= products.reorder_level)
       ORDER BY CASE
                  WHEN inventory.current_stock = 0 THEN 1
                  WHEN inventory.current_stock <= products.reorder_level / 2.0 THEN 2
                  ELSE 3
                END,
                inventory.current_stock::numeric / GREATEST(products.reorder_level, 1),
                products.name`,
    )
    return rows
  }
}
