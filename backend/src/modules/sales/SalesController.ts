import { Router } from 'express'
import { z } from 'zod'
import { invalid } from '../../http/ApiError.js'
import { withPrefix } from '../../http/ids.js'
import { id, money, readInput, wholeNumber } from '../../http/readInput.js'
import { currentUser } from '../../middleware/authenticate.middleware.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { CheckoutService } from './CheckoutService.js'
import type { Receipt } from './SalesRepository.js'

const checkoutInput = z.object({
  items: z
    .array(
      z.object({
        productId: id('This product no longer exists.'),
        qty: wholeNumber('A quantity is a whole number from 1 to 10,000.', 1, 10_000),
      }),
      { error: 'Scan at least one product before paying.' },
    )
    .min(1, 'Scan at least one product before paying.')
    .max(500, 'This sale has too many different products.'),
  tenderType: z.enum(['CASH', 'CARD'], { error: 'Choose cash or card.' }),
  tenderAmount: money('Enter the cash received, for example 500.'),
})

export function createSalesController(checkoutService: CheckoutService) {
  const router = Router()

  router.post('/sales/checkout', allowOnly('MANAGER', 'CASHIER'), async (request, response) => {
    const sale = readInput(checkoutInput, request.body)
    const saleKey = readSaleKey(request.get('Idempotency-Key'))
    const receipt = await checkoutService.checkout({ ...sale, saleKey }, currentUser(response))
    response.status(201).json(toPublicReceipt(receipt))
  })

  return router
}

function readSaleKey(header: string | undefined): string | null {
  if (!header) return null
  if (header.length > 64) throw invalid('Idempotency-Key', 'This sale key is too long.')
  return header
}

function toPublicReceipt({ id, items, ...receipt }: Receipt) {
  return {
    receiptId: withPrefix('R', id),
    ...receipt,
    items: items.map((item) => ({ ...item, productId: String(item.productId) })),
  }
}
