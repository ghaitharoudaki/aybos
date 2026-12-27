import { overDelivered } from './purchasing'

test('exactly 10% over is allowed, more needs a manager', () => {
  expect(overDelivered(100, 110)).toBe(false)
  expect(overDelivered(100, 111)).toBe(true)
  expect(overDelivered(5, 6)).toBe(true)
})
