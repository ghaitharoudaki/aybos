// Keeps the fake server honest: it has to follow docs/api-contract.md like the real one, which is
// tested in backend/tests.
import { ApiError, api } from '@/api/client'
import type { Role } from '@/api/types'
import { startSession } from '@/app/session'
import { DEMO_PASSWORD, demoUserFor } from './seed'

async function signInAs(role: Role) {
  startSession(await api.login(demoUserFor(role), DEMO_PASSWORD))
}
const fail = (call: Promise<unknown>) =>
  call.then(
    () => {
      throw new Error('expected the API to refuse')
    },
    (error: unknown) => error as ApiError,
  )
const productBySku = async (sku: string) => (await api.findProduct(sku))!

test('login refuses a wrong password and an inactive account differently', async () => {
  expect(await fail(api.login('manager', 'wrong'))).toMatchObject({
    status: 401,
    code: 'INVALID_CREDENTIALS',
  })
  expect(await fail(api.login('former', DEMO_PASSWORD))).toMatchObject({
    status: 403,
    code: 'ACCOUNT_INACTIVE',
  })
})

test('requests without a session get 401, with the wrong role 403', async () => {
  expect(await fail(api.products())).toMatchObject({ status: 401 })
  await signInAs('CASHIER')
  expect(await fail(api.users())).toMatchObject({ status: 403 })
  expect(await fail(api.dailyReport('2026-01-01'))).toMatchObject({ status: 403 })
})

test('checkout charges server prices, deducts stock and writes the ledger', async () => {
  await signInAs('MANAGER')
  const milk = await productBySku('DAI-001')
  const receipt = await api.checkout(
    {
      items: [{ productId: milk.id, qty: 2 }],
      tenderType: 'CASH',
      tenderAmount: 10_000,
    },
    'k1',
  )
  expect(receipt.items[0]).toMatchObject({ unitPrice: milk.sellingPrice, qty: 2 })
  expect(receipt.changeDue).toBeCloseTo(10_000 - receipt.total, 2)
  expect((await productBySku('DAI-001')).currentStock).toBe(milk.currentStock - 2)
  const [latest] = await api.movements(milk.id)
  expect(latest).toMatchObject({
    type: 'SALE',
    quantityDelta: -2,
    referenceId: receipt.receiptId,
    balanceAfter: milk.currentStock - 2,
  })
})

test('checkout is all or nothing when one product runs short', async () => {
  await signInAs('MANAGER')
  const milk = await productBySku('DAI-001')
  const scarce = await productBySku('BAK-002')
  const error = await fail(
    api.checkout(
      {
        items: [
          { productId: milk.id, qty: 1 },
          { productId: scarce.id, qty: scarce.currentStock + 1 },
        ],
        tenderType: 'CARD',
        tenderAmount: 0,
      },
      'k2',
    ),
  )
  expect(error).toMatchObject({
    status: 409,
    code: 'INSUFFICIENT_STOCK',
    details: { productId: scarce.id, available: scarce.currentStock },
  })
  expect((await productBySku('DAI-001')).currentStock).toBe(milk.currentStock)
})

test('checkout refuses too little cash', async () => {
  await signInAs('CASHIER')
  const milk = await productBySku('DAI-001')
  expect(
    await fail(
      api.checkout(
        {
          items: [{ productId: milk.id, qty: 1 }],
          tenderType: 'CASH',
          tenderAmount: 1,
        },
        'k3',
      ),
    ),
  ).toMatchObject({ status: 400, code: 'INSUFFICIENT_TENDER' })
})

test('only a manager can price below cost, and must say so', async () => {
  await signInAs('INVENTORY')
  const milk = await productBySku('DAI-001')
  const [category] = await api.categories()
  const input = {
    name: 'Test',
    sku: 'TST-1',
    barcode: '4006381333931',
    categoryId: category!.id,
    costPrice: 10,
    sellingPrice: 9,
    reorderLevel: 1,
    taxRate: 5,
    managerOverride: true,
  }
  expect(await fail(api.createProduct(input))).toMatchObject({ status: 409, code: 'BELOW_COST' })
  await signInAs('MANAGER')
  expect(await fail(api.setPrice(milk.id, 1, false))).toMatchObject({ code: 'BELOW_COST' })
  expect((await api.setPrice(milk.id, 1, true)).sellingPrice).toBe(1)
})

test('a duplicate barcode names the product that has it', async () => {
  await signInAs('MANAGER')
  const milk = await productBySku('DAI-001')
  expect(
    await fail(
      api.createProduct({
        name: 'Copy',
        sku: 'NEW-1',
        barcode: milk.barcode,
        categoryId: milk.categoryId,
        costPrice: 1,
        sellingPrice: 2,
        reorderLevel: 1,
        taxRate: 5,
      }),
    ),
  ).toMatchObject({
    status: 409,
    code: 'DUPLICATE',
    details: { field: 'barcode', existingName: milk.name },
  })
})

test('a write-off cannot take more than is on hand', async () => {
  await signInAs('INVENTORY')
  const milk = await productBySku('DAI-001')
  expect(
    await fail(
      api.adjustStock({
        productId: milk.id,
        type: 'DAMAGE',
        quantityDelta: -(milk.currentStock + 1),
        note: 'x',
      }),
    ),
  ).toMatchObject({ status: 409, code: 'INSUFFICIENT_STOCK' })
  expect(
    await api.adjustStock({
      productId: milk.id,
      type: 'DAMAGE',
      quantityDelta: -1,
      note: 'Leaking',
    }),
  ).toMatchObject({ newBalance: milk.currentStock - 1 })
})

test('a supplier with orders becomes inactive, one without is deleted', async () => {
  await signInAs('PURCHASING')
  const used = (await api.purchases())[0]!.supplierId
  expect(await api.removeSupplier(used)).toEqual({ outcome: 'INACTIVE' })
  const fresh = await api.createSupplier({
    name: 'New one',
    contactPerson: 'A',
    phone: '0999',
    email: 'a@b.co',
    address: '',
    paymentTerms: 'COD',
  })
  expect(await api.removeSupplier(fresh.id)).toEqual({ outcome: 'DELETED' })
})

test('an order runs from draft to completed and only then is stock full', async () => {
  await signInAs('PURCHASING')
  const milk = await productBySku('DAI-001')
  const supplier = (await api.suppliers()).find((s) => s.status === 'ACTIVE')!
  const draft = await api.createPurchase({
    supplierId: supplier.id,
    expectedDate: '2030-01-01',
    items: [{ productId: milk.id, qty: 100, unitCost: 5 }],
    submit: false,
  })
  expect(draft).toMatchObject({ status: 'DRAFT', totalCost: 500 })
  expect((await api.submitPurchase(draft.id)).status).toBe('PENDING')
  expect(await fail(api.approvePurchase(draft.id))).toMatchObject({ status: 403 })

  await signInAs('MANAGER')
  expect((await api.approvePurchase(draft.id)).status).toBe('ISSUED')

  await signInAs('INVENTORY')
  expect(
    await fail(api.receivePurchase(draft.id, [{ productId: milk.id, receivedQty: 111 }], true)),
  ).toMatchObject({ status: 403, code: 'MANAGER_SIGN_OFF_REQUIRED' })
  const partial = await api.receivePurchase(
    draft.id,
    [{ productId: milk.id, receivedQty: 60 }],
    false,
  )
  expect(partial.status).toBe('PARTIALLY_RECEIVED')
  const done = await api.receivePurchase(draft.id, [{ productId: milk.id, receivedQty: 40 }], false)
  expect(done.status).toBe('COMPLETED')
  expect(done.goodsReceivedNotes).toHaveLength(2)
  expect((await productBySku('DAI-001')).currentStock).toBe(milk.currentStock + 100)
})

test('the last active manager cannot be demoted or deactivated', async () => {
  await signInAs('MANAGER')
  const me = (await api.users()).find((u) => u.username === demoUserFor('MANAGER'))!
  expect(await fail(api.updateUser(me.id, { role: 'CASHIER' }))).toMatchObject({
    status: 409,
    code: 'LAST_MANAGER',
  })
  expect(await fail(api.updateUser(me.id, { status: 'INACTIVE' }))).toMatchObject({
    code: 'LAST_MANAGER',
  })
})

test('seed data is consistent: every ledger ends at the stock on hand', async () => {
  await signInAs('MANAGER')
  for (const product of await api.products()) {
    const [latest] = await api.movements(product.id)
    expect([product.sku, latest?.balanceAfter ?? 0]).toEqual([product.sku, product.currentStock])
  }
})

test('the daily report splits cash and card and ranks the top five', async () => {
  await signInAs('MANAGER')
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const report = await api.dailyReport(today)
  expect(report.cashTotal + report.cardTotal).toBeCloseTo(report.revenue, 2)
  expect(report.topProducts).toHaveLength(5)
  expect((await api.dailyReport('2001-01-01')).count).toBe(0)
})

test('sending the same sale twice returns the first receipt and sells once', async () => {
  await signInAs('CASHIER')
  const milk = await productBySku('DAI-001')
  const sale = {
    items: [{ productId: milk.id, qty: 1 }],
    tenderType: 'CARD' as const,
    tenderAmount: 0,
  }
  const first = await api.checkout(sale, 'sale-1')
  const second = await api.checkout(sale, 'sale-1')
  expect(second.receiptId).toBe(first.receiptId)
  expect((await productBySku('DAI-001')).currentStock).toBe(milk.currentStock - 1)
})

test('a low-stock alert says how many units are sold a day, averaged over four weeks', async () => {
  await signInAs('PURCHASING')
  const alert = (await api.lowStock()).find((candidate) => candidate.sku === 'BAK-002')!
  await signInAs('MANAGER')
  const movements = await api.movements(alert.productId)
  const unitsSold = movements
    .filter((movement) => movement.type === 'SALE')
    .reduce((total, movement) => total - movement.quantityDelta, 0)
  expect(alert.soldPerDay).toBeCloseTo(unitsSold / 28, 1)
  expect(alert.soldPerDay).toBeGreaterThan(0)
})

test('a receipt stores the tax of every line', async () => {
  await signInAs('CASHIER')
  const bread = await productBySku('BAK-001')
  const soap = await productBySku('HOU-001')
  const items = [bread, soap].map((product) => ({ productId: product.id, qty: 2 }))
  const receipt = await api.checkout({ items, tenderType: 'CARD', tenderAmount: 0 }, 'k4')
  expect(receipt.items.map((item) => item.taxAmount)).toEqual([0, 30])
  expect(receipt.tax).toBe(30)
})

test('only a manager can change the tax rate of an existing product', async () => {
  await signInAs('INVENTORY')
  const milk = await productBySku('DAI-001')
  expect(await fail(api.updateProduct(milk.id, { taxRate: 0 }))).toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
  })
  // Everything else on the form is still the clerk's work.
  expect(await api.updateProduct(milk.id, { reorderLevel: 25 })).toMatchObject({
    reorderLevel: 25,
    taxRate: 5,
  })

  await signInAs('MANAGER')
  expect((await api.updateProduct(milk.id, { taxRate: 0 })).taxRate).toBe(0)
})
