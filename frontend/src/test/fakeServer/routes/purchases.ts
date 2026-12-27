// Module 6: purchase orders and goods receiving (UC-10, UC-11).

import type { PurchaseInput, PurchaseOrder, PurchaseStatus } from '@/api/types'
import { overDelivered } from '@/domain/purchasing'
import { db, newId } from '../db'
import { canMove, orderTotal, statusAfterReceiving } from '../orderRules'
import { notFound, Refusal, route } from '../route'
import { changeStock, findProduct } from '../stock'

interface ReceivingInput {
  items: { productId: string; receivedQty: number }[]
  managerSignOff: boolean
}

function findOrder(orderId: string | undefined): PurchaseOrder {
  const order = db.purchases.find((candidate) => candidate.id === orderId)
  if (!order) throw notFound('purchase order')
  return order
}

function moveTo(order: PurchaseOrder, status: PurchaseStatus) {
  if (!canMove(order.status, status)) {
    throw new Refusal(
      409,
      'INVALID_STATE',
      'Someone else has already changed this order. Reload to see where it stands.',
      { status: order.status },
    )
  }
  order.status = status
}

/** The part of an order that the purchasing officer writes: supplier, date and lines. */
function orderContents(input: PurchaseInput) {
  const supplier = db.suppliers.find((candidate) => candidate.id === input.supplierId)
  if (!supplier) throw notFound('supplier')
  if (supplier.status === 'INACTIVE') {
    throw new Refusal(409, 'SUPPLIER_INACTIVE', `${supplier.name} is inactive.`, {
      field: 'supplierId',
    })
  }
  const items = input.items.map(({ productId, qty, unitCost }) => {
    const { name, sku } = findProduct(productId)
    return { productId, productName: name, sku, qty, unitCost, receivedQty: 0 }
  })
  return {
    supplierId: supplier.id,
    supplierName: supplier.name,
    expectedDate: input.expectedDate,
    items,
    totalCost: orderTotal(items),
  }
}

export const purchaseRoutes = [
  route('get', '/purchases', 'purchase.view', () => db.purchases),

  route('get', '/purchases/:id', 'purchase.view', ({ params }) => findOrder(params.id)),

  route<PurchaseInput>('post', '/purchases', 'purchase.create', ({ body, user }) => {
    const order: PurchaseOrder = {
      ...orderContents(body),
      id: newId('PO'),
      status: body.submit ? 'PENDING' : 'DRAFT',
      createdAt: new Date().toISOString(),
      createdBy: user.fullName,
      decidedBy: null,
      rejectionReason: null,
      goodsReceivedNotes: [],
    }
    db.purchases.unshift(order)
    return order
  }),

  route<PurchaseInput>('put', '/purchases/:id', 'purchase.create', ({ params, body }) => {
    const order = findOrder(params.id)
    if (order.status !== 'DRAFT') {
      throw new Refusal(409, 'INVALID_STATE', 'Only a draft can be edited.')
    }
    Object.assign(order, orderContents(body))
    if (body.submit) moveTo(order, 'PENDING')
    return order
  }),

  route('post', '/purchases/:id/submit', 'purchase.create', ({ params }) => {
    const order = findOrder(params.id)
    moveTo(order, 'PENDING')
    return order
  }),

  route('post', '/purchases/:id/approve', 'purchase.decide', ({ params, user }) => {
    const order = findOrder(params.id)
    moveTo(order, 'ISSUED')
    order.decidedBy = user.fullName
    return order
  }),

  route<{ reason: string }>('post', '/purchases/:id/reject', 'purchase.decide', (request) => {
    const order = findOrder(request.params.id)
    moveTo(order, 'REJECTED')
    order.decidedBy = request.user.fullName
    order.rejectionReason = request.body.reason
    return order
  }),

  route<ReceivingInput>('put', '/purchases/:id/receive', 'purchase.receive', (request) => {
    const { params, body, user } = request
    const order = findOrder(params.id)

    const itemsAfter = order.items.map((item) => {
      const delivered = body.items.find((line) => line.productId === item.productId)
      return { ...item, receivedQty: item.receivedQty + (delivered?.receivedQty ?? 0) }
    })
    const isOver = itemsAfter.some((item) => overDelivered(item.qty, item.receivedQty))
    const hasSignOff = user.role === 'MANAGER' && body.managerSignOff
    if (isOver && !hasSignOff) {
      throw new Refusal(
        403,
        'MANAGER_SIGN_OFF_REQUIRED',
        'The delivery is more than 10% over the order. A manager must sign off.',
      )
    }

    moveTo(order, statusAfterReceiving(itemsAfter))
    order.items = itemsAfter

    const received = body.items.filter((line) => line.receivedQty > 0)
    const noteId = newId('GRN')
    received.forEach((line) =>
      changeStock({
        productId: line.productId,
        type: 'PURCHASE_RECEIPT',
        quantityDelta: line.receivedQty,
        referenceId: noteId,
        userName: user.fullName,
      }),
    )
    order.goodsReceivedNotes.push({
      id: noteId,
      createdAt: new Date().toISOString(),
      receivedBy: user.fullName,
      items: received.map((line) => ({
        ...line,
        productName: findProduct(line.productId).name,
      })),
    })
    return order
  }),
]
