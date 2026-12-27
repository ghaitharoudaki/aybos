// The history of a product's stock (UC-07). Entries are only ever added, never changed.

import type { Database } from '../../database/database.js'
import { notFound } from '../../http/ApiError.js'
import { ProductRepository } from '../products/ProductRepository.js'
import { StockMovementRepository, type StockMovement } from './StockMovementRepository.js'

export class StockLedgerService {
  constructor(private readonly database: Database) {}

  async findMovements(productId: number): Promise<StockMovement[]> {
    const product = await new ProductRepository(this.database).findById(productId)
    if (!product) throw notFound('product')
    return new StockMovementRepository(this.database).findByProduct(productId)
  }
}
