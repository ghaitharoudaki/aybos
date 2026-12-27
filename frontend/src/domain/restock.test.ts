import { daysLeft, daysLeftText, nextStep, suggestedOrder } from './restock'

test('stock lasts as long as the recent daily sales allow', () => {
  expect(daysLeft(20, 4)).toBe(5)
  expect(daysLeft(19, 4)).toBe(4)
  expect(daysLeft(0, 4)).toBe(0)
})

test('without recent sales there is no honest answer', () => {
  expect(daysLeft(20, 0)).toBeNull()
})

test.each([
  [0, 3, 'Out of stock'],
  [2, 4, 'Less than a day left'],
  [4, 4, '1 day left'],
  [12, 4, '3 days left'],
  [12, 0, 'No recent sales'],
])('%i in stock at %i a day reads "%s"', (stock, soldPerDay, text) => {
  expect(daysLeftText(stock, soldPerDay)).toBe(text)
})

test('the suggested order fills the shelf to twice the reorder level', () => {
  expect(suggestedOrder(14, 0)).toBe(28)
  expect(suggestedOrder(20, 7)).toBe(33)
})

test('what is already on its way is not ordered again', () => {
  const orders = [
    {
      id: 'PO-1',
      status: 'ISSUED' as const,
      expectedDate: '2030-01-02',
      items: [{ productId: 'p1', qty: 48, receivedQty: 8 }],
    },
    {
      id: 'PO-2',
      status: 'PENDING' as const,
      expectedDate: '2030-01-05',
      items: [{ productId: 'p2', qty: 30, receivedQty: 0 }],
    },
    {
      id: 'PO-3',
      status: 'REJECTED' as const,
      expectedDate: '2030-01-05',
      items: [{ productId: 'p3', qty: 30, receivedQty: 0 }],
    },
  ]
  expect(nextStep('p1', 20, 0, orders)).toEqual({ kind: 'on-the-way', units: 40, order: orders[0] })
  expect(nextStep('p2', 20, 0, orders)).toEqual({ kind: 'waiting', units: 30, order: orders[1] })
  expect(nextStep('p3', 20, 0, orders)).toEqual({ kind: 'order', units: 40 })
})
