// Writing, sending and approving purchase orders (UC-10).

import { withTransaction, type Database, type Queryable } from '../../database/database.js'
import { ApiError, notFound } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'
import { ProductRepository } from '../products/ProductRepository.js'
import { SupplierRepository } from '../suppliers/SupplierRepository.js'
import {
  PurchaseOrderRepository,
  type OrderContents,
  type PurchaseOrder,
} from './PurchaseOrderRepository.js'
import { checkMove } from './PurchaseOrderStateMachine.js'

export class PurchaseOrderService {
  constructor(private readonly database: Database) {}

  findAll(): Promise<PurchaseOrder[]> {
    return new PurchaseOrderRepository(this.database).findAll()
  }

  async findById(orderId: number): Promise<PurchaseOrder> {
    const order = await new PurchaseOrderRepository(this.database).findById(orderId)
    if (!order) throw notFound('purchase order')
    return order
  }

  async create(contents: OrderContents, isSent: boolean, user: User): Promise<PurchaseOrder> {
    const orderId = await withTransaction(this.database, async (transaction) => {
      await checkContents(transaction, contents)
      const status = isSent ? 'PENDING' : 'DRAFT'
      return new PurchaseOrderRepository(transaction).create(contents, status, user.id)
    })
    return this.findById(orderId)
  }

  updateDraft(orderId: number, contents: OrderContents, isSent: boolean): Promise<PurchaseOrder> {
    return this.change(orderId, async (order, orders, transaction) => {
      if (order.status !== 'DRAFT') {
        throw new ApiError(409, 'INVALID_STATE', 'Only a draft can be edited.', {
          status: order.status,
        })
      }
      await checkContents(transaction, contents)
      await orders.replaceContents(orderId, contents)
      if (isSent) await orders.setStatus(orderId, 'PENDING')
    })
  }

  submit(orderId: number): Promise<PurchaseOrder> {
    return this.change(orderId, async (order, orders) => {
      checkMove(order.status, 'PENDING')
      await orders.setStatus(orderId, 'PENDING')
    })
  }

  approve(orderId: number, manager: User): Promise<PurchaseOrder> {
    return this.change(orderId, async (order, orders) => {
      checkMove(order.status, 'ISSUED')
      await orders.decide(orderId, 'ISSUED', manager.id, null)
    })
  }

  reject(orderId: number, reason: string, manager: User): Promise<PurchaseOrder> {
    return this.change(orderId, async (order, orders) => {
      checkMove(order.status, 'REJECTED')
      await orders.decide(orderId, 'REJECTED', manager.id, reason)
    })
  }

  /** Locks the order first, so that two people cannot change it at the same moment. */
  private async change(
    orderId: number,
    step: (
      order: PurchaseOrder,
      orders: PurchaseOrderRepository,
      transaction: Queryable,
    ) => Promise<void>,
  ): Promise<PurchaseOrder> {
    await withTransaction(this.database, async (transaction) => {
      const orders = new PurchaseOrderRepository(transaction)
      if (!(await orders.lock(orderId))) throw notFound('purchase order')
      await step((await orders.findById(orderId))!, orders, transaction)
    })
    return this.findById(orderId)
  }
}

async function checkContents(transaction: Queryable, { supplierId, items }: OrderContents) {
  const supplier = await new SupplierRepository(transaction).findById(supplierId)
  if (!supplier) throw notFound('supplier')
  if (supplier.status === 'INACTIVE') {
    throw new ApiError(409, 'SUPPLIER_INACTIVE', `${supplier.name} is inactive.`, {
      field: 'supplierId',
    })
  }
  const productIds = items.map((item) => item.productId)
  const products = await new ProductRepository(transaction).findByIds(productIds)
  if (products.length < productIds.length) throw notFound('product')
}
