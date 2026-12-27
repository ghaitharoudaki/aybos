// Module 3: checkout (UC-06). Everything is checked before anything is changed, which gives the
// same all-or-nothing result as the backend's database transaction.

import type { CheckoutInput, Receipt } from '@/api/types'
import { config } from '@/config'
import { addTax, minus, sum, times } from '@/domain/money'
import { db, newId } from '../db'
import { Refusal, route } from '../route'
import { changeStock, findProduct, refuseIfShort } from '../stock'

export const salesRoutes = [
  route<CheckoutInput>('post', '/sales/checkout', 'checkout.use', ({ body, user, headers }) => {
    const saleKey = headers.get('Idempotency-Key') ?? ''
    const earlierId = db.receiptIdBySaleKey[saleKey]
    if (earlierId) return db.receipts.find((receipt) => receipt.receiptId === earlierId)

    if (body.items.length === 0) {
      throw new Refusal(400, 'VALIDATION', 'Scan at least one product before paying.')
    }

    // Prices are read here, on the server. The till never sends them.
    const items = body.items.map(({ productId, qty }) => {
      const product = findProduct(productId)
      refuseIfShort(
        product,
        qty,
        `Only ${product.currentStock} of ${product.name} left in stock. The sale was not completed.`,
      )
      return {
        productId,
        name: product.name,
        qty,
        unitPrice: product.sellingPrice,
        lineTotal: times(product.sellingPrice, qty),
      }
    })

    const totals = addTax(sum(items.map((item) => item.lineTotal)), config.taxRate)
    const isCash = body.tenderType === 'CASH'
    if (isCash && body.tenderAmount < totals.total) {
      throw new Refusal(400, 'INSUFFICIENT_TENDER', 'The cash received is less than the total.')
    }
    const tenderAmount = isCash ? body.tenderAmount : totals.total

    const receipt: Receipt = {
      receiptId: newId('R'),
      createdAt: new Date().toISOString(),
      cashierName: user.fullName,
      items,
      ...totals,
      tenderType: body.tenderType,
      tenderAmount,
      changeDue: minus(tenderAmount, totals.total),
    }
    db.receipts.push(receipt)
    db.receiptIdBySaleKey[saleKey] = receipt.receiptId
    items.forEach((item) =>
      changeStock({
        productId: item.productId,
        type: 'SALE',
        quantityDelta: -item.qty,
        referenceId: receipt.receiptId,
        userName: user.fullName,
      }),
    )
    return receipt
  }),
]
