import type { Queryable } from '../../database/database.js'
import type { OrderStatus } from './PurchaseOrderStateMachine.js'

export interface OrderItem {
  itemId: number
  productId: number
  productName: string
  sku: string
  qty: number
  unitCost: number
  receivedQty: number
}

export interface GoodsReceivedNote {
  id: number
  createdAt: string
  receivedBy: string
  items: { productId: number; productName: string; receivedQty: number }[]
}

export interface PurchaseOrder {
  id: number
  supplierId: number
  supplierName: string
  status: OrderStatus
  expectedDate: string
  createdAt: Date
  createdBy: string
  decidedBy: string | null
  rejectionReason: string | null
  totalCost: number
  items: OrderItem[]
  goodsReceivedNotes: GoodsReceivedNote[]
}

export interface OrderContents {
  supplierId: number
  expectedDate: string
  items: { productId: number; qty: number; unitCost: number }[]
}

const SELECT_ORDER = `
  SELECT orders.po_id AS id,
         orders.supplier_id AS "supplierId",
         suppliers.name AS "supplierName",
         orders.status,
         orders.expected_date AS "expectedDate",
         orders.created_at::timestamptz AS "createdAt",
         creator.full_name AS "createdBy",
         approver.full_name AS "decidedBy",
         orders.rejection_reason AS "rejectionReason",
         (SELECT COALESCE(SUM(ordered_qty * unit_cost), 0)
          FROM po_items WHERE po_id = orders.po_id) AS "totalCost",
         (SELECT COALESCE(json_agg(json_build_object(
                   'itemId', po_items.po_item_id,
                   'productId', po_items.product_id,
                   'productName', products.name,
                   'sku', products.sku,
                   'qty', po_items.ordered_qty,
                   'unitCost', po_items.unit_cost,
                   'receivedQty', po_items.received_qty
                 ) ORDER BY po_items.po_item_id), '[]')
          FROM po_items
          JOIN products ON products.product_id = po_items.product_id
          WHERE po_items.po_id = orders.po_id) AS items,
         (SELECT COALESCE(json_agg(json_build_object(
                   'id', notes.grn_id,
                   'createdAt', notes.received_at::timestamptz,
                   'receivedBy', receiver.full_name,
                   'items', (SELECT COALESCE(json_agg(json_build_object(
                                      'productId', movements.product_id,
                                      'productName', products.name,
                                      'receivedQty', movements.quantity_delta
                                    ) ORDER BY movements.movement_id), '[]')
                             FROM stock_movement_log AS movements
                             JOIN products ON products.product_id = movements.product_id
                             WHERE movements.grn_id = notes.grn_id)
                 ) ORDER BY notes.grn_id), '[]')
          FROM goods_received_notes AS notes
          JOIN users AS receiver ON receiver.user_id = notes.received_by
          WHERE notes.po_id = orders.po_id) AS "goodsReceivedNotes"
  FROM purchase_orders AS orders
  JOIN suppliers ON suppliers.supplier_id = orders.supplier_id
  JOIN users AS creator ON creator.user_id = orders.created_by
  LEFT JOIN users AS approver ON approver.user_id = orders.approved_by`

export class PurchaseOrderRepository {
  constructor(private readonly db: Queryable) {}

  async findAll(): Promise<PurchaseOrder[]> {
    const { rows } = await this.db.query(
      `${SELECT_ORDER} ORDER BY orders.created_at DESC, orders.po_id DESC`,
    )
    return rows
  }

  async findById(orderId: number): Promise<PurchaseOrder | null> {
    const { rows } = await this.db.query(`${SELECT_ORDER} WHERE orders.po_id = $1`, [orderId])
    return rows[0] ?? null
  }

  /** Nobody else can change the order until the transaction ends. False if it does not exist. */
  async lock(orderId: number): Promise<boolean> {
    const { rowCount } = await this.db.query(
      'SELECT 1 FROM purchase_orders WHERE po_id = $1 FOR UPDATE',
      [orderId],
    )
    return rowCount === 1
  }

  async create(order: OrderContents, status: OrderStatus, createdBy: number): Promise<number> {
    const { rows } = await this.db.query(
      `INSERT INTO purchase_orders (supplier_id, expected_date, status, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING po_id`,
      [order.supplierId, order.expectedDate, status, createdBy],
    )
    const orderId: number = rows[0].po_id
    await this.addItems(orderId, order.items)
    return orderId
  }

  async replaceContents(orderId: number, order: OrderContents) {
    await this.db.query(
      'UPDATE purchase_orders SET supplier_id = $2, expected_date = $3 WHERE po_id = $1',
      [orderId, order.supplierId, order.expectedDate],
    )
    await this.db.query('DELETE FROM po_items WHERE po_id = $1', [orderId])
    await this.addItems(orderId, order.items)
  }

  async setStatus(orderId: number, status: OrderStatus) {
    await this.db.query('UPDATE purchase_orders SET status = $2 WHERE po_id = $1', [
      orderId,
      status,
    ])
  }

  async decide(
    orderId: number,
    status: 'ISSUED' | 'REJECTED',
    managerId: number,
    reason: string | null,
  ) {
    await this.db.query(
      `UPDATE purchase_orders
       SET status = $2, approved_by = $3, approved_at = CURRENT_TIMESTAMP, rejection_reason = $4
       WHERE po_id = $1`,
      [orderId, status, managerId, reason],
    )
  }

  /** `signedOffBy` is the manager who accepts more goods than were ordered, if any. */
  async createGoodsReceivedNote(orderId: number, receivedBy: number, signedOffBy: number | null) {
    const { rows } = await this.db.query(
      `INSERT INTO goods_received_notes (po_id, received_by, approved_by)
       VALUES ($1, $2, $3)
       RETURNING grn_id`,
      [orderId, receivedBy, signedOffBy],
    )
    return rows[0].grn_id as number
  }

  /** The database function raises the received quantity, the ledger and the stock in one step. */
  async receiveItem(noteId: number, itemId: number, units: number) {
    await this.db.query('SELECT receive_purchase_item($1, $2, $3)', [noteId, itemId, units])
  }

  private async addItems(orderId: number, items: OrderContents['items']) {
    for (const { productId, qty, unitCost } of items) {
      await this.db.query(
        `INSERT INTO po_items (po_id, product_id, ordered_qty, unit_cost)
         VALUES ($1, $2, $3, $4)`,
        [orderId, productId, qty, unitCost],
      )
    }
  }
}
