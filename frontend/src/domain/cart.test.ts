import {
  addProduct,
  cartTotals,
  changeDue,
  emptyCart,
  refreshStock,
  removeLine,
  setQty,
} from './cart'

const milk = {
  id: 'p1',
  name: 'Milk 1 L',
  sku: 'DAI-001',
  barcode: '1',
  sellingPrice: 12.5,
  taxRate: 5,
  currentStock: 3,
}
const bread = {
  id: 'p2',
  name: 'Flat bread',
  sku: 'BAK-001',
  barcode: '2',
  sellingPrice: 4,
  taxRate: 0,
  currentStock: 0,
}

test('scanning a new product adds one line and selects it', () => {
  const cart = addProduct(emptyCart, milk)
  expect(cart.lines).toMatchObject([{ productId: 'p1', qty: 1, unitPrice: 12.5 }])
  expect(cart.selectedId).toBe('p1')
})

test('scanning the same product again raises its quantity', () => {
  const cart = addProduct(addProduct(addProduct(emptyCart, milk), bread), milk)
  expect(cart.lines.map((l) => [l.productId, l.qty])).toEqual([
    ['p1', 2],
    ['p2', 1],
  ])
  expect(cart.selectedId).toBe('p1')
})

test('quantity zero removes the line', () => {
  expect(setQty(addProduct(emptyCart, milk), 'p1', 0).lines).toEqual([])
})

test('removing a line selects its neighbour so the keyboard keeps working', () => {
  const cart = addProduct(addProduct(emptyCart, milk), bread)
  expect(removeLine(cart, 'p2').selectedId).toBe('p1')
  expect(removeLine(removeLine(cart, 'p2'), 'p1').selectedId).toBeNull()
})

test('totals tax every product at its own rate', () => {
  const cart = setQty(addProduct(addProduct(emptyCart, milk), bread), 'p1', 2)
  expect(cartTotals(cart)).toEqual({ subtotal: 29, tax: 1.25, total: 30.25, units: 3 })
})

test('change due is exact, and null while the cash is short', () => {
  expect(changeDue(30.45, 50)).toBe(19.55)
  expect(changeDue(30.45, 30.45)).toBe(0)
  expect(changeDue(30.45, 30)).toBeNull()
})

test('a line knows when it asks for more than the shelf has', () => {
  const cart = setQty(addProduct(emptyCart, milk), 'p1', 4)
  expect(cart.lines[0]!.available).toBe(3)
  expect(refreshStock(cart, 'p1', 1).lines[0]!.available).toBe(1)
})
