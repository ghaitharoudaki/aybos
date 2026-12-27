import { barcodeBars, barcodeProblem, isBarcode } from './barcode'

test('accepts valid EAN-13 and UPC-A check digits', () => {
  expect(isBarcode('4006381333931')).toBe(true)
  expect(isBarcode('036000291452')).toBe(true)
})

test('rejects a mistyped digit', () => {
  expect(isBarcode('4006381333932')).toBe(false)
})

test('says what is wrong and how to fix it', () => {
  expect(barcodeProblem('12345')).toBe('A barcode has 12 or 13 digits. This one has 5.')
  expect(barcodeProblem('4006381333932')).toBe(
    'The last digit should be 1. Check for a typing mistake.',
  )
  expect(barcodeProblem('40063813339AB')).toBe('A barcode has digits only.')
  expect(barcodeProblem('4006381333931')).toBeNull()
})

test('draws the standard 95-module EAN-13 pattern', () => {
  // Reference encoding for 4006381333931: first digit 4 selects parity LGLLGG.
  expect(barcodeBars('4006381333931')).toBe(
    '101' +
      '0001101' +
      '0100111' +
      '0101111' +
      '0111101' +
      '0001001' +
      '0110011' +
      '01010' +
      '1000010' +
      '1000010' +
      '1000010' +
      '1110100' +
      '1000010' +
      '1100110' +
      '101',
  )
})

test('draws UPC-A as EAN-13 with a leading zero', () => {
  expect(barcodeBars('036000291452')).toBe(barcodeBars('0036000291452'))
  expect(barcodeBars('036000291452')).toHaveLength(95)
})
