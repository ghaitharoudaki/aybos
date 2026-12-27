// Module 5: supplier directory (UC-09). A supplier with orders is never deleted.

import { db, newId } from '../db'
import { notFound, Refusal, route } from '../route'

function findSupplier(supplierId) {
  const supplier = db.suppliers.find((candidate) => candidate.id === supplierId)
  if (!supplier) throw notFound('supplier')
  return supplier
}

function refuseTakenName(name, ownId) {
  const isTaken = db.suppliers.some(
    (supplier) => supplier.id !== ownId && supplier.name.toLowerCase() === name?.toLowerCase(),
  )
  if (isTaken) {
    throw new Refusal(409, 'DUPLICATE', 'A supplier with this name is already registered.', {
      field: 'name',
    })
  }
}

export const supplierRoutes = [
  route('get', '/suppliers', 'supplier.edit', () => db.suppliers),

  route('post', '/suppliers', 'supplier.edit', ({ body }) => {
    refuseTakenName(body.name)
    const supplier = { ...body, id: newId('supplier'), status: 'ACTIVE' }
    db.suppliers.push(supplier)
    return supplier
  }),

  route('put', '/suppliers/:id', 'supplier.edit', ({ params, body }) => {
    const supplier = findSupplier(params.id)
    refuseTakenName(body.name, supplier.id)
    return Object.assign(supplier, body)
  }),

  route('delete', '/suppliers/:id', 'supplier.edit', ({ params }) => {
    const supplier = findSupplier(params.id)
    const hasOrders = db.purchases.some((order) => order.supplierId === supplier.id)
    if (hasOrders) {
      supplier.status = 'INACTIVE'
      return { outcome: 'INACTIVE' }
    }
    db.suppliers = db.suppliers.filter((candidate) => candidate !== supplier)
    return { outcome: 'DELETED' }
  }),
]
