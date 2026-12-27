// Module 3: checkout (UC-06). Everything is checked before anything is changed, which gives the
// same all-or-nothing result as the backend's database transaction.

import type { CheckoutInput, Receipt } from '@/api/types'
import { minus, times } from '@/domain/money'
import { saleTotals, taxOn } from '@/domain/tax'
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

    // Prices and tax rates are read here, on the server. The till never sends them.
    const lines = body.items.map(({ productId, qty }) => {
      const product = findProduct(productId)
      refuseIfShort(
        product,
        qty,
        `Only ${product.currentStock} of ${product.name} left in stock. The sale was not completed.`,
      )
      return { product, qty, taxRate: product.taxRate, lineTotal: times(product.sellingPrice, qty) }
    })

    const totals = saleTotals(lines)
    const isCash = body.tenderType === 'CASH'
    if (isCash && body.tenderAmount < totals.total) {
      throw new Refusal(400, 'INSUFFICIENT_TENDER', 'The cash received is less than the total.')
    }
    const tenderAmount = isCash ? body.tenderAmount : totals.total

    const receipt: Receipt = {
      receiptId: newId('R'),
      createdAt: new Date().toISOString(),
      cashierName: user.fullName,
      items: lines.map(({ product, qty, taxRate, lineTotal }) => ({
        productId: product.id,
        name: product.name,
        qty,
        unitPrice: product.sellingPrice,
        lineTotal,
        taxAmount: taxOn(lineTotal, taxRate),
      })),
      ...totals,
      tenderType: body.tenderType,
      tenderAmount,
      changeDue: minus(tenderAmount, totals.total),
    }
    db.receipts.push(receipt)
    db.receiptIdBySaleKey[saleKey] = receipt.receiptId
    receipt.items.forEach((item) =>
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
