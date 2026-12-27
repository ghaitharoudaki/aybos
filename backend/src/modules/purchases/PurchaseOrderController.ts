import { Router } from 'express'
import { z } from 'zod'
import { numberFrom, withPrefix } from '../../http/ids.js'
import { day, id, money, readInput, requiredText, wholeNumber } from '../../http/readInput.js'
import { currentUser } from '../../middleware/authenticate.middleware.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { GoodsReceivingService } from './GoodsReceivingService.js'
import type { PurchaseOrder } from './PurchaseOrderRepository.js'
import type { PurchaseOrderService } from './PurchaseOrderService.js'

const orderInput = z.object({
  supplierId: id('Choose a supplier.'),
  expectedDate: day('Choose the day the goods should arrive.'),
  items: z
    .array(
      z.object({
        productId: id('Choose a product.'),
        qty: wholeNumber('Enter a whole number of units.', 1),
        unitCost: money('Enter a price.'),
      }),
      { error: 'Add at least one product.' },
    )
    .min(1, 'Add at least one product.')
    .max(200, 'This order has too many products.')
    .refine(hasNoRepeatedProduct, 'A product can appear only once in an order.'),
  submit: z.boolean().default(false),
})

const rejectionInput = z.object({ reason: requiredText('Write the reason.', 255) })

const deliveryInput = z.object({
  items: z
    .array(
      z.object({
        productId: id('Choose a product.'),
        receivedQty: wholeNumber('Enter what arrived, or 0 if nothing did.', 0),
      }),
      { error: 'Enter what arrived.' },
    )
    .min(1, 'Enter what arrived.')
    .refine(hasNoRepeatedProduct, 'A product can appear only once in a delivery.'),
  managerSignOff: z.boolean().default(false),
})

export function createPurchaseOrderController(
  orderService: PurchaseOrderService,
  receivingService: GoodsReceivingService,
) {
  const router = Router()
  const canView = allowOnly('MANAGER', 'INVENTORY', 'PURCHASING')
  const canWrite = allowOnly('MANAGER', 'PURCHASING')
  const canDecide = allowOnly('MANAGER')
  const canReceive = allowOnly('MANAGER', 'INVENTORY')
  const orderIdFrom = (text: string | string[] | undefined) =>
    numberFrom('PO', text, 'purchase order')

  router.get('/purchases', canView, async (_request, response) => {
    const orders = await orderService.findAll()
    response.json(orders.map(toPublicOrder))
  })

  router.get('/purchases/:id', canView, async (request, response) => {
    response.json(toPublicOrder(await orderService.findById(orderIdFrom(request.params.id))))
  })

  router.post('/purchases', canWrite, async (request, response) => {
    const { submit, ...contents } = readInput(orderInput, request.body)
    const order = await orderService.create(contents, submit, currentUser(response))
    response.status(201).json(toPublicOrder(order))
  })

  router.put('/purchases/:id', canWrite, async (request, response) => {
    const { submit, ...contents } = readInput(orderInput, request.body)
    const orderId = orderIdFrom(request.params.id)
    response.json(toPublicOrder(await orderService.updateDraft(orderId, contents, submit)))
  })

  router.post('/purchases/:id/submit', canWrite, async (request, response) => {
    response.json(toPublicOrder(await orderService.submit(orderIdFrom(request.params.id))))
  })

  router.post('/purchases/:id/approve', canDecide, async (request, response) => {
    const orderId = orderIdFrom(request.params.id)
    response.json(toPublicOrder(await orderService.approve(orderId, currentUser(response))))
  })

  router.post('/purchases/:id/reject', canDecide, async (request, response) => {
    const orderId = orderIdFrom(request.params.id)
    const { reason } = readInput(rejectionInput, request.body)
    response.json(toPublicOrder(await orderService.reject(orderId, reason, currentUser(response))))
  })

  router.put('/purchases/:id/receive', canReceive, async (request, response) => {
    const orderId = orderIdFrom(request.params.id)
    const { items, managerSignOff } = readInput(deliveryInput, request.body)
    await receivingService.receive(orderId, items, managerSignOff, currentUser(response))
    response.json(toPublicOrder(await orderService.findById(orderId)))
  })

  return router
}

function hasNoRepeatedProduct(items: { productId: number }[]): boolean {
  return new Set(items.map((item) => item.productId)).size === items.length
}

function toPublicOrder(order: PurchaseOrder) {
  return {
    ...order,
    id: withPrefix('PO', order.id),
    supplierId: String(order.supplierId),
    items: order.items.map(({ itemId: _internal, ...item }) => ({
      ...item,
      productId: String(item.productId),
    })),
    goodsReceivedNotes: order.goodsReceivedNotes.map((note) => ({
      ...note,
      id: withPrefix('GRN', note.id),
      createdAt: new Date(note.createdAt).toISOString(),
      items: note.items.map((item) => ({ ...item, productId: String(item.productId) })),
    })),
  }
}
