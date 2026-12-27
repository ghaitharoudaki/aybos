// Module 4: stock ledger and write-offs (UC-07, UC-08).

import { db } from '../db'
import { Refusal, route } from '../route'
import { changeStock, findProduct, refuseIfShort } from '../stock'

export const inventoryRoutes = [
  route('get', '/inventory/:productId/movements', 'stock.view', ({ params }) => {
    const { id } = findProduct(params.productId)
    return db.movements.filter((movement) => movement.productId === id).toReversed()
  }),

  route('post', '/inventory/adjust', 'stock.view', ({ body, user }) => {
    const product = findProduct(body.productId)
    if (!body.note.trim()) {
      throw new Refusal(400, 'VALIDATION', 'Write a short note about what happened.', {
        field: 'note',
      })
    }
    const unitsToRemove = -body.quantityDelta
    refuseIfShort(
      product,
      unitsToRemove,
      `Cannot write off ${unitsToRemove} units. Total on hand is only ${product.currentStock}.`,
    )
    changeStock({ ...body, userName: user.fullName })
    return { newBalance: product.currentStock }
  }),
]
