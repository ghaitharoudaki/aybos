import { as, productBySku, sql } from './testApi.js'

const supplier = {
  name: 'Midan Bakery',
  contactPerson: 'Ziad Omar',
  phone: '+963 11 555 0200',
  email: 'ziad@bakery.example',
  address: '',
  paymentTerms: 'COD',
}

describe('suppliers', () => {
  test('are registered, edited and never registered twice', async () => {
    const officer = await as('PURCHASING')
    const created = await officer.post('/suppliers').send(supplier)
    expect(created.status).toBe(201)
    expect(created.body).toEqual({ ...supplier, id: expect.any(String), status: 'ACTIVE' })

    const edited = await officer.put(`/suppliers/${created.body.id}`).send({ address: 'Midan' })
    expect(edited.body).toMatchObject({ name: 'Midan Bakery', address: 'Midan' })

    const again = await officer.post('/suppliers').send({ ...supplier, name: 'midan bakery' })
    expect([again.status, again.body.details.field]).toEqual([409, 'name'])
  })

  test('with orders become inactive, others are deleted', async () => {
    const officer = await as('PURCHASING')
    const [withOrders] = (await officer.get('/suppliers')).body
    expect((await officer.delete(`/suppliers/${withOrders.id}`)).body).toEqual({
      outcome: 'INACTIVE',
    })
    const fresh = (await officer.post('/suppliers').send(supplier)).body
    expect((await officer.delete(`/suppliers/${fresh.id}`)).body).toEqual({ outcome: 'DELETED' })
    expect((await officer.delete(`/suppliers/${fresh.id}`)).status).toBe(404)
  })
})

describe('purchase orders', () => {
  async function createOrder(qty = 100, submit = true) {
    const officer = await as('PURCHASING')
    const milk = await productBySku('DAI-001')
    const [first] = (await officer.get('/suppliers')).body
    const response = await officer.post('/purchases').send({
      supplierId: first.id,
      expectedDate: '2099-01-01',
      items: [{ productId: milk.id, qty, unitCost: 5.5 }],
      submit,
    })
    return { order: response.body, milk, officer, response }
  }

  const receive = async (
    role: 'INVENTORY' | 'MANAGER',
    orderId: string,
    productId: string,
    receivedQty: number,
    managerSignOff = false,
  ) =>
    (await as(role))
      .put(`/purchases/${orderId}/receive`)
      .send({ items: [{ productId, receivedQty }], managerSignOff })

  test('the list is complete and newest first', async () => {
    const { body } = await (await as('INVENTORY')).get('/purchases')
    expect(body).toHaveLength(5)
    expect(body[0]).toMatchObject({
      id: expect.stringMatching(/^PO-\d+$/),
      supplierName: 'Ghouta Dairy Farms',
      status: 'PENDING',
      expectedDate: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      createdBy: 'Sami Darwish',
      decidedBy: null,
      totalCost: 7770,
      goodsReceivedNotes: [],
    })
    expect(body[0].items).toContainEqual(
      expect.objectContaining({
        qty: 30,
        unitCost: 175,
        receivedQty: 0,
        sku: 'DAI-004',
      }),
    )
  })

  test('run from draft to completed, and stock rises only with the goods', async () => {
    const { order, milk, officer, response } = await createOrder(100, false)
    expect(response.status).toBe(201)
    expect(order).toMatchObject({ status: 'DRAFT', totalCost: 550 })

    const change = {
      supplierId: order.supplierId,
      expectedDate: '2099-02-01',
      items: [{ productId: milk.id, qty: 50, unitCost: 6 }],
      submit: false,
    }
    expect((await officer.put(`/purchases/${order.id}`).send(change)).body).toMatchObject({
      totalCost: 300,
      expectedDate: '2099-02-01',
    })
    expect((await officer.post(`/purchases/${order.id}/submit`)).body.status).toBe('PENDING')
    expect((await officer.put(`/purchases/${order.id}`).send(change)).body.code).toBe(
      'INVALID_STATE',
    )
    expect((await officer.post(`/purchases/${order.id}/approve`)).status).toBe(403)

    const manager = await as('MANAGER')
    expect((await manager.post(`/purchases/${order.id}/approve`)).body).toMatchObject({
      status: 'ISSUED',
      decidedBy: 'Rana Haddad',
    })
    expect((await manager.post(`/purchases/${order.id}/approve`)).body.code).toBe('INVALID_STATE')

    expect((await receive('INVENTORY', order.id, milk.id, 30)).body.status).toBe(
      'PARTIALLY_RECEIVED',
    )
    const done = (await receive('INVENTORY', order.id, milk.id, 20)).body
    expect(done.status).toBe('COMPLETED')
    expect(done.items[0].receivedQty).toBe(50)
    expect(done.goodsReceivedNotes).toHaveLength(2)
    expect(done.goodsReceivedNotes[0]).toMatchObject({
      id: expect.stringMatching(/^GRN-\d+$/),
      receivedBy: 'Lina Khoury',
      items: [{ productId: milk.id, productName: 'Whole milk 1 L', receivedQty: 30 }],
    })
    expect((await productBySku('DAI-001')).currentStock).toBe(64 + 50)
  })

  test('a rejected order keeps the reason and can never be received', async () => {
    const { order, milk } = await createOrder()
    const manager = await as('MANAGER')
    expect((await manager.post(`/purchases/${order.id}/reject`).send({ reason: '' })).status).toBe(
      400,
    )
    const rejected = await manager
      .post(`/purchases/${order.id}/reject`)
      .send({ reason: 'Too much' })
    expect(rejected.body).toMatchObject({ status: 'REJECTED', rejectionReason: 'Too much' })
    expect((await receive('MANAGER', order.id, milk.id, 1)).body.code).toBe('INVALID_STATE')
  })

  test('up to 10% extra is fine, more needs a manager who signs off', async () => {
    const { order, milk } = await createOrder(100)
    await (await as('MANAGER')).post(`/purchases/${order.id}/approve`)
    const byClerk = await receive('INVENTORY', order.id, milk.id, 111, true)
    expect([byClerk.status, byClerk.body.code]).toEqual([403, 'MANAGER_SIGN_OFF_REQUIRED'])
    expect((await receive('MANAGER', order.id, milk.id, 111)).status).toBe(403)
    expect((await receive('INVENTORY', order.id, milk.id, 90)).body.status).toBe(
      'PARTIALLY_RECEIVED',
    )
    expect((await receive('MANAGER', order.id, milk.id, 21, true)).body.status).toBe('COMPLETED')
    expect((await productBySku('DAI-001')).currentStock).toBe(64 + 111)
  })

  test('two clerks recording the same delivery at once do not count it twice', async () => {
    const { order, milk } = await createOrder(100)
    await (await as('MANAGER')).post(`/purchases/${order.id}/approve`)
    const answers = await Promise.all(
      [1, 2].map(() => receive('INVENTORY', order.id, milk.id, 100)),
    )
    expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409])
    expect((await productBySku('DAI-001')).currentStock).toBe(164)
  })

  test('mistakes in an order are refused', async () => {
    const officer = await as('PURCHASING')
    const milk = await productBySku('DAI-001')
    const [first] = (await officer.get('/suppliers')).body
    const line = { productId: milk.id, qty: 1, unitCost: 1 }
    const order = { supplierId: first.id, expectedDate: '2099-01-01', items: [line], submit: true }
    const post = (change: object) => officer.post('/purchases').send({ ...order, ...change })

    expect((await post({ items: [] })).status).toBe(400)
    expect((await post({ items: [line, line] })).status).toBe(400)
    expect((await post({ expectedDate: '2026-02-31' })).body.details.field).toBe('expectedDate')
    expect((await post({ supplierId: '9999' })).status).toBe(404)
    await sql(`UPDATE suppliers SET status = 'INACTIVE' WHERE supplier_id = $1`, [first.id])
    expect((await post({})).body.code).toBe('SUPPLIER_INACTIVE')
  })
})
