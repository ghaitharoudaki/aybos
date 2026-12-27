// Checkout (UC-06). The most important rule of the store lives here: a sale is saved completely or
// not at all, and stock never goes below zero, no matter how many tills sell at the same time.

import {
  violatedConstraint,
  withTransaction,
  type Database,
  type Queryable,
} from '../../database/database.js'
import { ApiError, notFound } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'
import { InventoryRepository } from '../inventory/InventoryRepository.js'
import { ProductRepository, type Product } from '../products/ProductRepository.js'
import { SalesRepository, type Receipt, type TenderType } from './SalesRepository.js'
import { addMoney, calculateLine, calculateTotals } from './TaxCalculator.js'

export interface CartItem {
  productId: number
  qty: number
}

export interface Sale {
  items: CartItem[]
  tenderType: TenderType
  /** Cash that the customer handed over. Not used for a card payment. */
  tenderAmount: number
  /** Names this one sale, so that sending it twice sells it once. */
  saleKey: string | null
}

export class CheckoutService {
  constructor(private readonly database: Database) {}

  async checkout(sale: Sale, cashier: User): Promise<Receipt> {
    const earlierReceipt = await this.findEarlierReceipt(sale.saleKey)
    if (earlierReceipt) return earlierReceipt

    try {
      return await withTransaction(this.database, (transaction) =>
        this.sell(transaction, sale, cashier),
      )
    } catch (error) {
      // The same sale arrived twice at the same moment, and the other one was faster.
      const isRepeated = violatedConstraint(error) === 'sales_receipts_idempotency_key_key'
      const otherReceipt = isRepeated ? await this.findEarlierReceipt(sale.saleKey) : null
      if (otherReceipt) return otherReceipt
      throw error
    }
  }

  private async sell(transaction: Queryable, sale: Sale, cashier: User): Promise<Receipt> {
    const cart = mergeRepeatedProducts(sale.items)
    const productIds = cart.map((item) => item.productId)

    // 1. Lock the stock first. From here on no other till can sell these products.
    const stock = await new InventoryRepository(transaction).lockStock(productIds)
    const products = await new ProductRepository(transaction).findByIds(productIds)

    // 2. Check every line, and read prices and tax rates here. The till never sends them.
    const items = cart.map(({ productId, qty }) => {
      const product = products.find((candidate) => candidate.id === productId)
      if (!product) throw notFound('product')
      checkCanBeSold(product, qty, stock.get(productId) ?? 0)
      const { name, sellingPrice: unitPrice, taxRate } = product
      return { productId, name, qty, unitPrice, ...calculateLine({ unitPrice, qty, taxRate }) }
    })

    // 3. Check the payment.
    const totals = calculateTotals(items)
    const tenderAmount = sale.tenderType === 'CASH' ? sale.tenderAmount : totals.total
    if (tenderAmount < totals.total) {
      throw new ApiError(400, 'INSUFFICIENT_TENDER', 'The cash received is less than the total.')
    }

    // 4. Save. The database lowers the stock and writes the ledger for every item.
    const sales = new SalesRepository(transaction)
    const receiptId = await sales.createReceipt({
      ...totals,
      cashierId: cashier.id,
      tenderType: sale.tenderType,
      tenderAmount,
      changeDue: addMoney([tenderAmount, -totals.total]),
      saleKey: sale.saleKey,
    })
    for (const item of items) await sales.addItem(receiptId, item)
    return sales.findById(receiptId)
  }

  private async findEarlierReceipt(saleKey: string | null): Promise<Receipt | null> {
    return saleKey ? new SalesRepository(this.database).findBySaleKey(saleKey) : null
  }
}

function mergeRepeatedProducts(items: CartItem[]): CartItem[] {
  const quantities = new Map<number, number>()
  for (const { productId, qty } of items) {
    quantities.set(productId, (quantities.get(productId) ?? 0) + qty)
  }
  return [...quantities].map(([productId, qty]) => ({ productId, qty }))
}

function checkCanBeSold(product: Product, qty: number, inStock: number) {
  if (!product.isActive) {
    throw new ApiError(
      409,
      'PRODUCT_ARCHIVED',
      `${product.name} is no longer on sale. Remove it to finish the sale.`,
    )
  }
  if (qty > inStock) {
    throw new ApiError(
      409,
      'INSUFFICIENT_STOCK',
      `Only ${inStock} of ${product.name} left in stock. The sale was not completed.`,
      { productId: String(product.id), available: inStock },
    )
  }
}
