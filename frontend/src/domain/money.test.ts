import { addTax, formatMoney, parseAmount, times } from './money'

test('formats with grouping and always two decimals so columns line up', () => {
  expect(formatMoney(1234.5)).toBe('1,234.50')
})

test('multiplies without floating point drift', () => {
  expect(times(0.1, 3)).toBe(0.3)
  expect(times(19.99, 3)).toBe(59.97)
})

test('rounds tax half up to two decimals', () => {
  expect(addTax(10.1, 0.05)).toEqual({ subtotal: 10.1, tax: 0.51, total: 10.61 })
  expect(addTax(1.1, 0.05)).toEqual({ subtotal: 1.1, tax: 0.06, total: 1.16 })
})

test.each([
  ['1,250.50', 1250.5],
  [' 300 ', 300],
  ['0.5', 0.5],
  ['٣٠٠', 300],
  ['١٢٫٥', 12.5],
])('reads the amount %s', (text, value) => {
  expect(parseAmount(text)).toBe(value)
})

test.each(['', 'abc', '-5', '1.234', '1.2.3'])('refuses %s as an amount', (text) => {
  expect(parseAmount(text)).toBeNull()
})
