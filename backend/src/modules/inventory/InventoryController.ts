import { Router } from 'express'
import { z } from 'zod'
import { parseId, withPrefix } from '../../http/ids.js'
import { id, readInput, requiredText, wholeNumber } from '../../http/readInput.js'
import { currentUser } from '../../middleware/authenticate.middleware.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { InventoryAdjustmentService } from './InventoryAdjustmentService.js'
import type { StockLedgerService } from './StockLedgerService.js'
import type { StockMovement } from './StockMovementRepository.js'

const writeOffInput = z.object({
  productId: id('Choose a product.'),
  type: z.enum(['DAMAGE', 'EXPIRY', 'ADJUSTMENT'], { error: 'Choose what happened.' }),
  quantityDelta: wholeNumber('A write-off takes at least one unit away.', -1_000_000, -1),
  note: requiredText('Write a short note about what happened.', 255),
})

export function createInventoryController(
  ledgerService: StockLedgerService,
  adjustmentService: InventoryAdjustmentService,
) {
  const router = Router()
  const stockRoles = allowOnly('MANAGER', 'INVENTORY')

  router.get('/inventory/:productId/movements', stockRoles, async (request, response) => {
    const productId = parseId(request.params.productId, 'product')
    const movements = await ledgerService.findMovements(productId)
    response.json(movements.map(toPublicMovement))
  })

  router.post('/inventory/adjust', stockRoles, async (request, response) => {
    const { quantityDelta, ...writeOff } = readInput(writeOffInput, request.body)
    const newBalance = await adjustmentService.writeOff(
      { ...writeOff, units: -quantityDelta },
      currentUser(response),
    )
    response.json({ newBalance })
  })

  return router
}

function toPublicMovement(movement: StockMovement) {
  const { id, productId, receiptId, grnId, reason, ...rest } = movement
  let referenceId: string | null = null
  if (receiptId !== null) referenceId = withPrefix('R', receiptId)
  if (grnId !== null) referenceId = withPrefix('GRN', grnId)
  return {
    ...rest,
    id: String(id),
    productId: String(productId),
    referenceId,
    // Sales and deliveries explain themselves through their document. A note is what a person wrote.
    note: referenceId === null ? reason : null,
  }
}
