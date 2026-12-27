import type { Queryable } from '../../database/database.js'

export type TenderType = 'CASH' | 'CARD'

export interface ReceiptItem {
  productId: number
  name: string
  qty: number
  unitPrice: number
  lineTotal: number
  taxAmount: number
}

export interface Receipt {
  id: number
  createdAt: Date
  cashierName: string
  items: ReceiptItem[]
  subtotal: number
  tax: number
  total: number
  tenderType: TenderType
  tenderAmount: number
  changeDue: number
}

export type NewReceipt = Omit<Receipt, 'id' | 'createdAt' | 'cashierName' | 'items'> & {
  cashierId: number
  saleKey: string | null
}

export class SalesRepository {
  constructor(private readonly db: Queryable) {}

  async createReceipt(receipt: NewReceipt): Promise<number> {
    const { rows } = await this.db.query(
      `INSERT INTO sales_receipts
         (cashier_id, subtotal, tax_total, total, tender_type, amount_tendered, change_due,
          idempotency_key)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING receipt_id`,
      [
        receipt.cashierId,
        receipt.subtotal,
        receipt.tax,
        receipt.total,
        receipt.tenderType,
        receipt.tenderAmount,
        receipt.changeDue,
        receipt.saleKey,
      ],
    )
    return rows[0].receipt_id
  }

  /** The database then lowers the stock and writes the ledger, in the trigger trg_record_sale_stock. */
  async addItem(receiptId: number, item: ReceiptItem) {
    await this.db.query(
      `INSERT INTO sales_items
         (receipt_id, product_id, quantity, unit_price, tax_amount, line_total)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [receiptId, item.productId, item.qty, item.unitPrice, item.taxAmount, item.lineTotal],
    )
  }

  async findById(receiptId: number): Promise<Receipt> {
    const receipts = await this.find('receipt_id = $1', receiptId)
    return receipts[0]!
  }

  async findBySaleKey(saleKey: string): Promise<Receipt | null> {
    const receipts = await this.find('idempotency_key = $1', saleKey)
    return receipts[0] ?? null
  }

  private async find(condition: string, value: unknown): Promise<Receipt[]> {
    const { rows } = await this.db.query(
      `SELECT receipt_id AS id,
              created_at::timestamptz AS "createdAt",
              users.full_name AS "cashierName",
              subtotal,
              tax_total AS tax,
              total,
              tender_type AS "tenderType",
              amount_tendered AS "tenderAmount",
              change_due AS "changeDue",
              (SELECT json_agg(json_build_object(
                        'productId', sales_items.product_id,
                        'name', products.name,
                        'qty', sales_items.quantity,
                        'unitPrice', sales_items.unit_price,
                        'lineTotal', sales_items.line_total,
                        'taxAmount', sales_items.tax_amount
                      ) ORDER BY sale_item_id)
               FROM sales_items
               JOIN products ON products.product_id = sales_items.product_id
               WHERE sales_items.receipt_id = sales_receipts.receipt_id) AS items
       FROM sales_receipts
       JOIN users ON users.user_id = sales_receipts.cashier_id
       WHERE ${condition}`,
      [value],
    )
    return rows
  }
}
