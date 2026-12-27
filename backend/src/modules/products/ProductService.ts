// The catalogue and its prices (UC-03, UC-04).

import { violatedConstraint, withTransaction, type Database } from '../../database/database.js'
import { duplicate, invalid, notFound } from '../../http/ApiError.js'
import type { User } from '../auth/UserRepository.js'
import { PriceAuditRepository } from './PriceAuditRepository.js'
import {
  ProductRepository,
  type NewProduct,
  type Product,
  type ProductChanges,
} from './ProductRepository.js'
import { checkBarcode, checkBelowCost, checkTaxChange } from './ProductValidator.js'

export class ProductService {
  private readonly products: ProductRepository

  constructor(private readonly database: Database) {
    this.products = new ProductRepository(database)
  }

  /** The till looks up one code or lists what it can sell. Everyone else also sees archived products. */
  async find(user: User, code?: string): Promise<Product[]> {
    if (code) return this.products.findOnSaleByCode(code)
    if (user.role === 'CASHIER') return this.products.findAllOnSale()
    return this.products.findAll()
  }

  async create(product: NewProduct, isLossConfirmed: boolean, user: User): Promise<Product> {
    checkBarcode(product.barcode)
    const { sellingPrice, costPrice } = product
    const isBelowCost = checkBelowCost(sellingPrice, costPrice, user, isLossConfirmed)

    const productId = await this.explainConflicts(product, () =>
      withTransaction(this.database, async (transaction) => {
        const newId = await new ProductRepository(transaction).create(product)
        if (isBelowCost) {
          await new PriceAuditRepository(transaction).record({
            productId: newId,
            oldPrice: sellingPrice,
            newPrice: sellingPrice,
            isBelowCost,
            changedBy: user.id,
          })
        }
        return newId
      }),
    )
    return (await this.products.findById(productId))!
  }

  async update(productId: number, changes: ProductChanges, user: User): Promise<Product> {
    if (changes.barcode !== undefined) checkBarcode(changes.barcode)

    await this.explainConflicts(changes, () =>
      withTransaction(this.database, async (transaction) => {
        const products = new ProductRepository(transaction)
        const product = await products.findByIdAndLock(productId)
        if (!product) throw notFound('product')

        checkTaxChange(changes.taxRate, product.taxRate, user)
        const hasNewCost =
          changes.costPrice !== undefined && changes.costPrice !== product.costPrice
        // Raising the cost above the price is the same loss as lowering the price below the cost.
        if (hasNewCost) checkBelowCost(product.sellingPrice, changes.costPrice!, user, true)

        await products.update(productId, changes)
      }),
    )
    return (await this.products.findById(productId))!
  }

  async setPrice(
    productId: number,
    newPrice: number,
    isLossConfirmed: boolean,
    user: User,
  ): Promise<Product> {
    await withTransaction(this.database, async (transaction) => {
      const products = new ProductRepository(transaction)
      const product = await products.findByIdAndLock(productId)
      if (!product) throw notFound('product')

      const { sellingPrice: oldPrice, costPrice } = product
      const isBelowCost = checkBelowCost(newPrice, costPrice, user, isLossConfirmed)
      if (newPrice === oldPrice) return

      await products.setPrice(productId, newPrice)
      await new PriceAuditRepository(transaction).record({
        productId,
        oldPrice,
        newPrice,
        isBelowCost,
        changedBy: user.id,
      })
    })
    return (await this.products.findById(productId))!
  }

  /**
   * The database guarantees that a barcode or SKU exists only once, even if two people save at the
   * same moment. This turns its refusal into a sentence that names the other product.
   */
  private async explainConflicts<Result>(
    product: { barcode?: string; sku?: string },
    save: () => Promise<Result>,
  ): Promise<Result> {
    try {
      return await save()
    } catch (error) {
      switch (violatedConstraint(error)) {
        case 'products_barcode_key': {
          const name = await this.products.findNameByBarcodeOrSku('barcode', product.barcode!)
          throw duplicate('barcode', `Barcode already registered to product: ${name}.`, name)
        }
        case 'products_sku_key': {
          const name = await this.products.findNameByBarcodeOrSku('sku', product.sku!)
          throw duplicate('sku', `SKU already used by product: ${name}.`, name)
        }
        case 'fk_products_category':
          throw invalid('categoryId', 'This category no longer exists. Choose another one.')
        default:
          throw error
      }
    }
  }
}
