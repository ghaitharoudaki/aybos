// Module 2: catalogue, categories and prices (UC-03, UC-04).

import type { Product, ProductDetailsInput, ProductInput, ProductOnSale } from '@/api/types'
import { barcodeProblem } from '@/domain/barcode'
import { can } from '@/domain/permissions'
import { db, newId } from '../db'
import { notFound, Refusal, route } from '../route'
import type { StoredUser } from '../seed'
import { findProduct } from '../stock'

function refuseDuplicates(input: Partial<ProductDetailsInput>, ownId?: string) {
  const others = db.products.filter((product) => product.id !== ownId)
  const sameBarcode = others.find((product) => product.barcode === input.barcode)
  if (sameBarcode) {
    throw new Refusal(
      409,
      'DUPLICATE',
      `Barcode already registered to product: ${sameBarcode.name}.`,
      { field: 'barcode', existingName: sameBarcode.name },
    )
  }
  const sameSku = others.find((product) => product.sku === input.sku)
  if (sameSku) {
    throw new Refusal(409, 'DUPLICATE', `SKU already used by product: ${sameSku.name}.`, {
      field: 'sku',
      existingName: sameSku.name,
    })
  }
}

function refuseBadBarcode(barcode: string | undefined) {
  const problem = barcode === undefined ? null : barcodeProblem(barcode)
  if (problem) throw new Refusal(400, 'VALIDATION', problem, { field: 'barcode' })
}

function refuseBelowCost(
  sellingPrice: number,
  costPrice: number,
  user: StoredUser,
  managerOverride = false,
) {
  if (sellingPrice >= costPrice) return
  const isConfirmedByManager = user.role === 'MANAGER' && managerOverride
  if (!isConfirmedByManager) {
    throw new Refusal(
      409,
      'BELOW_COST',
      'The selling price is below cost. Only a manager can confirm this.',
    )
  }
}

/** The tax rate decides what customers pay, so changing it is as sensitive as changing a price. */
function refuseTaxChangeByOthers(newRate: number | undefined, product: Product, user: StoredUser) {
  const isChange = newRate !== undefined && newRate !== product.taxRate
  if (isChange && !can(user.role, 'price.edit')) {
    throw new Refusal(403, 'FORBIDDEN', 'Only a manager can change the tax rate.')
  }
}

function categoryName(categoryId: string): string {
  const category = db.categories.find((candidate) => candidate.id === categoryId)
  if (!category) throw notFound('category')
  return category.name
}

function refuseTakenCategoryName(name: string, ownId?: string) {
  const isTaken = db.categories.some(
    (category) => category.id !== ownId && category.name.toLowerCase() === name.toLowerCase(),
  )
  if (isTaken) {
    throw new Refusal(409, 'DUPLICATE', 'A category with this name already exists.', {
      field: 'name',
    })
  }
}

function withoutCost(product: Product): ProductOnSale {
  // An undefined value is left out of the JSON that is sent.
  return { ...product, costPrice: undefined } as ProductOnSale
}

export const productRoutes = [
  // A cashier gets only what is on sale, and without the cost price.
  route('get', '/products', 'everyone', ({ query, user }) => {
    const code = query.get('code')
    const onSale = db.products.filter((product) => product.status === 'ACTIVE')
    const matches = onSale.filter(
      ({ barcode, sku }) => barcode === code || sku.toLowerCase() === code?.toLowerCase(),
    )
    if (user.role === 'CASHIER') return (code ? matches : onSale).map(withoutCost)
    return code ? matches : db.products
  }),

  route<ProductInput>('post', '/products', 'product.edit', ({ body, user }) => {
    refuseBadBarcode(body.barcode)
    refuseDuplicates(body)
    refuseBelowCost(body.sellingPrice, body.costPrice, user, body.managerOverride)
    const product: Product = {
      id: newId('product'),
      name: body.name,
      sku: body.sku,
      barcode: body.barcode,
      categoryId: body.categoryId,
      costPrice: body.costPrice,
      sellingPrice: body.sellingPrice,
      taxRate: body.taxRate,
      reorderLevel: body.reorderLevel,
      categoryName: categoryName(body.categoryId),
      currentStock: 0,
      status: 'ACTIVE',
    }
    db.products.push(product)
    return product
  }),

  route<Partial<ProductDetailsInput>>('put', '/products/:id', 'product.edit', (request) => {
    const { params, body, user } = request
    const product = findProduct(params.id!)
    refuseBadBarcode(body.barcode)
    refuseDuplicates(body, product.id)
    refuseTaxChangeByOthers(body.taxRate, product, user)
    // Raising the cost above the current price is the same risk as lowering the price.
    if (body.costPrice !== undefined && body.costPrice !== product.costPrice) {
      refuseBelowCost(product.sellingPrice, body.costPrice, user, true)
    }
    Object.assign(product, body)
    product.categoryName = categoryName(product.categoryId)
    return product
  }),

  route<{ sellingPrice: number; managerOverride: boolean }>(
    'put',
    '/products/:id/price',
    'price.edit',
    ({ params, body, user }) => {
      const product = findProduct(params.id!)
      refuseBelowCost(body.sellingPrice, product.costPrice, user, body.managerOverride)
      product.sellingPrice = body.sellingPrice
      return product
    },
  ),

  route('get', '/categories', 'product.view', () => db.categories),

  route<{ name: string }>('post', '/categories', 'category.edit', ({ body }) => {
    refuseTakenCategoryName(body.name)
    const category = { id: newId('cat'), name: body.name }
    db.categories.push(category)
    return category
  }),

  route<{ name: string }>('put', '/categories/:id', 'category.edit', ({ params, body }) => {
    const category = db.categories.find((candidate) => candidate.id === params.id)
    if (!category) throw notFound('category')
    refuseTakenCategoryName(body.name, category.id)
    category.name = body.name
    db.products
      .filter((product) => product.categoryId === category.id)
      .forEach((product) => (product.categoryName = category.name))
    return category
  }),
]
