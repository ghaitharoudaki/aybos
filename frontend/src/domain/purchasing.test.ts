import { canMove, orderTotal, overDelivered, statusAfterReceiving } from './purchasing'

test('follows the order lifecycle and nothing else', () => {
  expect(canMove('DRAFT', 'PENDING')).toBe(true)
  expect(canMove('PENDING', 'ISSUED')).toBe(true)
  expect(canMove('PENDING', 'REJECTED')).toBe(true)
  expect(canMove('ISSUED', 'PARTIALLY_RECEIVED')).toBe(true)
  expect(canMove('PARTIALLY_RECEIVED', 'COMPLETED')).toBe(true)
  expect(canMove('DRAFT', 'ISSUED')).toBe(false)
  expect(canMove('REJECTED', 'PENDING')).toBe(false)
  expect(canMove('COMPLETED', 'ISSUED')).toBe(false)
})

test('sums the order without drift', () => {
  expect(
    orderTotal([
      { qty: 3, unitCost: 0.1 },
      { qty: 2, unitCost: 19.99 },
    ]),
  ).toBe(40.28)
})

test('exactly 10% over is allowed, more needs a manager', () => {
  expect(overDelivered(100, 110)).toBe(false)
  expect(overDelivered(100, 111)).toBe(true)
  expect(overDelivered(5, 6)).toBe(true)
})

test('is complete only when every line has arrived', () => {
  expect(
    statusAfterReceiving([
      { qty: 5, receivedQty: 5 },
      { qty: 2, receivedQty: 1 },
    ]),
  ).toBe('PARTIALLY_RECEIVED')
  expect(
    statusAfterReceiving([
      { qty: 5, receivedQty: 6 },
      { qty: 2, receivedQty: 2 },
    ]),
  ).toBe('COMPLETED')
})
