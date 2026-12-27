import { ScanBuffer } from './scanBuffer'

function type(buffer: ScanBuffer, keys: string, gapMs: number, start = 1000) {
  let t = start
  let result: string | null = null
  for (const key of [...keys, 'Enter']) {
    result = buffer.press(key, t)
    t += gapMs
  }
  return result
}

test('recognises a scanner burst that ends with Enter', () => {
  expect(type(new ScanBuffer(), '4006381333931', 8)).toBe('4006381333931')
})

test('ignores a person typing', () => {
  expect(type(new ScanBuffer(), '4006381333931', 140)).toBeNull()
})

test('ignores short bursts such as a quick 50 then Enter', () => {
  expect(type(new ScanBuffer(), '50', 8)).toBeNull()
})

test('starts fresh after a pause, so a typed digit does not corrupt the scan', () => {
  const buffer = new ScanBuffer()
  buffer.press('7', 0)
  expect(type(buffer, '4006381333931', 8, 900)).toBe('4006381333931')
})

test('reads two scans in a row', () => {
  const buffer = new ScanBuffer()
  expect(type(buffer, '4006381333931', 8, 0)).toBe('4006381333931')
  expect(type(buffer, '036000291452', 8, 200)).toBe('036000291452')
})

test('skips modifier keys that some scanners send', () => {
  const buffer = new ScanBuffer()
  let t = 0
  for (const key of ['A', 'Shift', 'B', 'C', '-', '1', '2']) buffer.press(key, (t += 5))
  expect(buffer.press('Enter', t + 5)).toBe('ABC-12')
})
