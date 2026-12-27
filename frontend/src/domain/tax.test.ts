import { saleTotals, taxOn } from './tax'

test.each([
  [120, 5, 6],
  [40, 0, 0],
  [150, 10, 15],
  [19.99, 7.5, 1.5],
])('tax on %d at %d%% is %d', (amount, taxRate, tax) => {
  expect(taxOn(amount, taxRate)).toBe(tax)
})

test('half a cent is rounded up', () => {
  expect(taxOn(10.1, 5)).toBe(0.51)
  expect(taxOn(1.1, 5)).toBe(0.06)
})

test('each product is taxed at its own rate', () => {
  const lines = [
    { lineTotal: 40, taxRate: 0 },
    { lineTotal: 240, taxRate: 5 },
    { lineTotal: 150, taxRate: 10 },
  ]
  expect(saleTotals(lines)).toEqual({ subtotal: 430, tax: 27, total: 457 })
})

test('tax is rounded on every line, exactly as it is stored on the receipt', () => {
  const lines = [
    { lineTotal: 0.1, taxRate: 5 },
    { lineTotal: 0.1, taxRate: 5 },
  ]
  // Half a cent on each line becomes 0.01 + 0.01. Taxing the sum of 0.20 would give only 0.01.
  expect(saleTotals(lines)).toEqual({ subtotal: 0.2, tax: 0.02, total: 0.22 })
})
