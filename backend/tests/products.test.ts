import { as, productBySku, sql } from './testApi.js'

async function newProduct(changes: object = {}) {
  const milk = await productBySku('DAI-001')
  return {
    name: 'Butter 200 g',
    sku: 'dai-009',
    barcode: '4006381333931',
    categoryId: milk.categoryId,
    costPrice: 90,
    sellingPrice: 120.5,
    taxRate: 5,
    reorderLevel: 10,
    ...changes,
  }
}

test('the catalogue has everything the screens show', async () => {
  const response = await (await as('PURCHASING')).get('/products')
  expect(response.body).toHaveLength(26)
  expect(await productBySku('DAI-001')).toEqual({
    id: expect.any(String),
    name: 'Whole milk 1 L',
    sku: 'DAI-001',
    barcode: '6211002004116',
    categoryId: expect.any(String),
    categoryName: 'Dairy',
    costPrice: 98,
    sellingPrice: 120,
    taxRate: 5,
    reorderLevel: 30,
    currentStock: 64,
    status: 'ACTIVE',
  })
})

test('the till finds one product by barcode or SKU, and nothing for an unknown code', async () => {
  const cashier = await as('CASHIER')
  expect((await cashier.get('/products?code=6211002004116')).body[0].sku).toBe('DAI-001')
  expect((await cashier.get('/products?code=dai-001')).body[0].sku).toBe('DAI-001')
  expect((await cashier.get('/products?code=999')).body).toEqual([])
})

test('a cashier sees every product on sale, but never what the store paid for it', async () => {
  const bread = await productBySku('BAK-001')
  await (await as('MANAGER')).put(`/products/${bread.id}`).send({ status: 'ARCHIVED' })

  const cashier = await as('CASHIER')
  const { status, body: products } = await cashier.get('/products')
  expect(status).toBe(200)
  expect(products).toHaveLength(25)
  expect(products).not.toContainEqual(expect.objectContaining({ sku: 'BAK-001' }))

  const lookup = await cashier.get('/products?code=DAI-001')
  for (const product of [...products, ...lookup.body]) {
    expect(product).toHaveProperty('sellingPrice')
    expect(product).not.toHaveProperty('costPrice')
  }
})

test('a clerk registers a product, which starts with stock 0', async () => {
  const response = await (await as('INVENTORY')).post('/products').send(await newProduct())
  expect(response.status).toBe(201)
  expect(response.body).toMatchObject({ sku: 'DAI-009', sellingPrice: 120.5, currentStock: 0 })
})

test('a barcode in use names the other product', async () => {
  const milk = await productBySku('DAI-001')
  const response = await (
    await as('MANAGER')
  )
    .post('/products')
    .send(await newProduct({ barcode: milk.barcode }))
  expect(response.status).toBe(409)
  expect(response.body).toMatchObject({
    code: 'DUPLICATE',
    details: { field: 'barcode', existingName: 'Whole milk 1 L' },
  })
})

test.each([
  ['barcode', { barcode: '4006381333932' }],
  ['name', { name: '  ' }],
  ['taxRate', { taxRate: 101 }],
  ['costPrice', { costPrice: 1.234 }],
  ['reorderLevel', { reorderLevel: 1.5 }],
])('a wrong %s is refused at that field', async (field, change) => {
  const response = await (await as('MANAGER')).post('/products').send(await newProduct(change))
  expect([response.status, response.body.code, response.body.details.field]).toEqual([
    400,
    'VALIDATION',
    field,
  ])
})

test('selling below cost needs a manager who confirms it, and is logged', async () => {
  const below = await newProduct({ sellingPrice: 80, managerOverride: true })
  const clerk = await (await as('INVENTORY')).post('/products').send(below)
  expect([clerk.status, clerk.body.code]).toEqual([409, 'BELOW_COST'])

  const manager = await as('MANAGER')
  const milk = await productBySku('DAI-001')
  const price = (sellingPrice: number, managerOverride: boolean) =>
    manager.put(`/products/${milk.id}/price`).send({ sellingPrice, managerOverride })
  expect((await price(90, false)).body.code).toBe('BELOW_COST')
  expect((await price(90, true)).body.sellingPrice).toBe(90)
  expect((await price(130, false)).body.sellingPrice).toBe(130)

  const log = await sql(
    'SELECT old_price, new_price, below_cost_override FROM price_audit_log ORDER BY audit_id',
  )
  expect(log).toEqual([
    { old_price: 120, new_price: 90, below_cost_override: true },
    { old_price: 90, new_price: 130, below_cost_override: false },
  ])
})

test('only a manager changes a price or a tax rate', async () => {
  const milk = await productBySku('DAI-001')
  const clerk = await as('INVENTORY')
  const price = await clerk.put(`/products/${milk.id}/price`).send({ sellingPrice: 130 })
  expect(price.status).toBe(403)
  const tax = await clerk.put(`/products/${milk.id}`).send({ taxRate: 0 })
  expect([tax.status, tax.body.code]).toEqual([403, 'FORBIDDEN'])

  const reorder = await clerk.put(`/products/${milk.id}`).send({ reorderLevel: 25 })
  expect(reorder.body).toMatchObject({ reorderLevel: 25, taxRate: 5 })
  const byManager = await (await as('MANAGER')).put(`/products/${milk.id}`).send({ taxRate: 0 })
  expect(byManager.body.taxRate).toBe(0)
})

test('an archived product can no longer be found by the till', async () => {
  const milk = await productBySku('DAI-001')
  await (await as('MANAGER')).put(`/products/${milk.id}`).send({ status: 'ARCHIVED' })
  expect(await productBySku('DAI-001')).toBeUndefined()
})

test('an unknown product is 404, also with an id that makes no sense', async () => {
  const manager = await as('MANAGER')
  expect((await manager.put('/products/999999').send({ reorderLevel: 1 })).status).toBe(404)
  expect((await manager.put('/products/abc').send({ reorderLevel: 1 })).status).toBe(404)
})

test('categories can be added and renamed, but not twice under one name', async () => {
  const manager = await as('MANAGER')
  const created = await manager.post('/categories').send({ name: 'Frozen' })
  expect(created.status).toBe(201)
  const again = await manager.post('/categories').send({ name: 'FROZEN' })
  expect([again.status, again.body.details.field]).toEqual([409, 'name'])
  const renamed = await manager.put(`/categories/${created.body.id}`).send({ name: 'Freezer' })
  expect(renamed.body).toEqual({ id: created.body.id, name: 'Freezer' })
  expect((await (await as('INVENTORY')).post('/categories').send({ name: 'X' })).status).toBe(403)
})
