import { stockLevel } from './stock'

test.each([
  [0, 10, 'OUT_OF_STOCK'],
  [1, 10, 'CRITICAL'],
  [5, 10, 'CRITICAL'],
  [6, 10, 'LOW'],
  [10, 10, 'LOW'],
  [11, 10, 'HEALTHY'],
  [2, 5, 'CRITICAL'],
  [3, 5, 'LOW'],
  [0, 0, 'OUT_OF_STOCK'],
  [1, 0, 'HEALTHY'],
] as const)('stock %i with reorder level %i is %s', (stock, reorder, level) => {
  expect(stockLevel(stock, reorder)).toBe(level)
})
