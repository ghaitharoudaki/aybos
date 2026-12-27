// The supplier directory (UC-09).

import { violatedConstraint, type Database } from '../../database/database.js'
import { duplicate, notFound } from '../../http/ApiError.js'
import {
  SupplierRepository,
  type NewSupplier,
  type Supplier,
  type SupplierChanges,
} from './SupplierRepository.js'

export class SupplierService {
  private readonly suppliers: SupplierRepository

  constructor(database: Database) {
    this.suppliers = new SupplierRepository(database)
  }

  findAll(): Promise<Supplier[]> {
    return this.suppliers.findAll()
  }

  create(supplier: NewSupplier): Promise<Supplier> {
    return explainTakenName(() => this.suppliers.create(supplier))
  }

  async update(supplierId: number, changes: SupplierChanges): Promise<Supplier> {
    const supplier = await explainTakenName(() => this.suppliers.update(supplierId, changes))
    if (!supplier) throw notFound('supplier')
    return supplier
  }

  /**
   * A supplier with purchase orders is never deleted, only made inactive, so that old orders keep
   * their supplier. The database itself refuses the deletion, even if an order was added just now.
   */
  async remove(supplierId: number): Promise<'DELETED' | 'INACTIVE'> {
    try {
      const wasDeleted = await this.suppliers.delete(supplierId)
      if (!wasDeleted) throw notFound('supplier')
      return 'DELETED'
    } catch (error) {
      if (violatedConstraint(error) !== 'fk_po_supplier') throw error
      await this.suppliers.update(supplierId, { status: 'INACTIVE' })
      return 'INACTIVE'
    }
  }
}

async function explainTakenName<Result>(save: () => Promise<Result>): Promise<Result> {
  try {
    return await save()
  } catch (error) {
    const constraint = violatedConstraint(error)
    if (constraint === 'uq_suppliers_name' || constraint === 'suppliers_name_key') {
      throw duplicate('name', 'A supplier with this name is already registered.')
    }
    throw error
  }
}
