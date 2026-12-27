// The daily sales summary and cash reconciliation (UC-13).

import type { Database } from '../../database/database.js'

export interface DailyReport {
  date: string
  revenue: number
  cashTotal: number
  cardTotal: number
  tax: number
  count: number
  averageBasket: number
  topProducts: { productId: string; name: string; qty: number; revenue: number }[]
}

// From midnight to midnight in the store's time zone.
const ON_THIS_DAY =
  'sales_receipts.created_at >= $1::date AND sales_receipts.created_at < $1::date + 1'

export class ReportingService {
  constructor(private readonly database: Database) {}

  async createDailyReport(date: string): Promise<DailyReport> {
    const totals = await this.database.query(
      `SELECT COALESCE(SUM(total), 0) AS revenue,
              COALESCE(SUM(total) FILTER (WHERE tender_type = 'CASH'), 0) AS "cashTotal",
              COALESCE(SUM(total) FILTER (WHERE tender_type = 'CARD'), 0) AS "cardTotal",
              COALESCE(SUM(tax_total), 0) AS tax,
              COUNT(*) AS count,
              COALESCE(ROUND(AVG(total), 2), 0) AS "averageBasket"
       FROM sales_receipts
       WHERE ${ON_THIS_DAY}`,
      [date],
    )
    const topProducts = await this.database.query(
      `SELECT products.product_id::text AS "productId",
              products.name,
              SUM(sales_items.quantity) AS qty,
              SUM(sales_items.line_total) AS revenue
       FROM sales_items
       JOIN sales_receipts ON sales_receipts.receipt_id = sales_items.receipt_id
       JOIN products ON products.product_id = sales_items.product_id
       WHERE ${ON_THIS_DAY}
       GROUP BY products.product_id, products.name
       ORDER BY revenue DESC, products.name
       LIMIT 5`,
      [date],
    )
    return { date, ...totals.rows[0], topProducts: topProducts.rows }
  }
}
