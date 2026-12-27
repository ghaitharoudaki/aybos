import { Router } from 'express'
import { z } from 'zod'
import { parseId } from '../../http/ids.js'
import { id, money, readInput, requiredText, wholeNumber } from '../../http/readInput.js'
import { currentUser } from '../../middleware/authenticate.middleware.js'
import { allowOnly } from '../../middleware/roleGuard.middleware.js'
import type { Product } from './ProductRepository.js'
import type { ProductService } from './ProductService.js'

const PRICE_MESSAGE = 'Enter a price, for example 120 or 85.50.'

const details = z.object({
  name: requiredText('Enter the product name.'),
  sku: requiredText('Enter a short code, for example DAI-001.', 30).toUpperCase(),
  barcode: requiredText('Enter the barcode.', 14),
  categoryId: id('Choose a category.'),
  costPrice: money(PRICE_MESSAGE),
  taxRate: money('Enter the tax rate from 0 to 100.').max(100, 'Enter the tax rate from 0 to 100.'),
  reorderLevel: wholeNumber('Enter a whole number, for example 20.', 0),
})

const newProductInput = details.extend({
  sellingPrice: money(PRICE_MESSAGE),
  managerOverride: z.boolean().default(false),
})

const productChangesInput = details.partial().extend({
  status: z.enum(['ACTIVE', 'ARCHIVED']).optional(),
})

const priceInput = z.object({
  sellingPrice: money(PRICE_MESSAGE),
  managerOverride: z.boolean().default(false),
})

export function createProductController(productService: ProductService) {
  const router = Router()

  router.get('/products', async (request, response) => {
    const { code } = request.query
    const user = currentUser(response)
    const products = await productService.find(user, typeof code === 'string' ? code : undefined)
    response.json(products.map(user.role === 'CASHIER' ? toProductWithoutCost : toPublicProduct))
  })

  router.post('/products', allowOnly('MANAGER', 'INVENTORY'), async (request, response) => {
    const { managerOverride, ...product } = readInput(newProductInput, request.body)
    const created = await productService.create(product, managerOverride, currentUser(response))
    response.status(201).json(toPublicProduct(created))
  })

  router.put('/products/:id', allowOnly('MANAGER', 'INVENTORY'), async (request, response) => {
    const productId = parseId(request.params.id, 'product')
    const { status, ...changes } = readInput(productChangesInput, request.body)
    const isActive = status === undefined ? undefined : status === 'ACTIVE'
    const updated = await productService.update(
      productId,
      { ...changes, isActive },
      currentUser(response),
    )
    response.json(toPublicProduct(updated))
  })

  router.put('/products/:id/price', allowOnly('MANAGER'), async (request, response) => {
    const productId = parseId(request.params.id, 'product')
    const { sellingPrice, managerOverride } = readInput(priceInput, request.body)
    const updated = await productService.setPrice(
      productId,
      sellingPrice,
      managerOverride,
      currentUser(response),
    )
    response.json(toPublicProduct(updated))
  })

  return router
}

/** What the store pays its suppliers is not for the till. */
function toProductWithoutCost(product: Product) {
  const { costPrice: _hidden, ...rest } = toPublicProduct(product)
  return rest
}

function toPublicProduct({ isActive, ...product }: Product) {
  return {
    ...product,
    id: String(product.id),
    categoryId: String(product.categoryId),
    status: isActive ? 'ACTIVE' : 'ARCHIVED',
  }
}
