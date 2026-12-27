// Barcodes on retail products: EAN-13 (13 digits) and UPC-A (12 digits).
// A UPC-A code is simply an EAN-13 code with a leading zero, so both share one path.

// Every digit is drawn as seven modules: 1 is a black bar, 0 is a white space.
// The left half of a barcode mixes two versions of each digit ("odd" and "even").
// The mix is how the very first digit, which has no bars of its own, is encoded.
const LEFT_ODD = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
]
const RIGHT = LEFT_ODD.map(invertBits)
const LEFT_EVEN = RIGHT.map(reverseBits)

// For each possible first digit: which version the six left digits use.
const LEFT_PATTERNS = [
  'OOOOOO',
  'OOEOEE',
  'OOEEOE',
  'OOEEEO',
  'OEOOEE',
  'OEEOOE',
  'OEEEOO',
  'OEOEOE',
  'OEOEEO',
  'OEEOEO',
]

const EDGE_GUARD = '101'
const MIDDLE_GUARD = '01010'

/** Returns null when the code is fine, otherwise a sentence that says how to fix it. */
export function barcodeProblem(code: string): string | null {
  if (!/^\d*$/.test(code)) {
    return 'A barcode has digits only.'
  }
  if (code.length !== 12 && code.length !== 13) {
    return `A barcode has 12 or 13 digits. This one has ${code.length}.`
  }

  const ean13 = toEan13(code)
  const expected = checkDigit(ean13.slice(0, 12))
  const actual = Number(ean13[12])
  if (actual !== expected) {
    return `The last digit should be ${expected}. Check for a typing mistake.`
  }
  return null
}

export function isBarcode(code: string): boolean {
  return barcodeProblem(code) === null
}

/** The 95 modules of the printed symbol, 1 for a bar and 0 for a space. */
export function barcodeBars(code: string): string {
  const ean13 = toEan13(code)
  const pattern = LEFT_PATTERNS[Number(ean13[0])]!

  const leftHalf = [...ean13.slice(1, 7)].map((digit, position) => {
    const version = pattern[position] === 'O' ? LEFT_ODD : LEFT_EVEN
    return version[Number(digit)]
  })
  const rightHalf = [...ean13.slice(7)].map((digit) => RIGHT[Number(digit)])

  return [EDGE_GUARD, ...leftHalf, MIDDLE_GUARD, ...rightHalf, EDGE_GUARD].join('')
}

/** Digits are weighted 1, 3, 1, 3 ... and the check digit rounds the sum up to a multiple of ten. */
export function checkDigit(first12Digits: string): number {
  let sum = 0
  ;[...first12Digits].forEach((digit, position) => {
    const weight = position % 2 === 0 ? 1 : 3
    sum += Number(digit) * weight
  })
  return (10 - (sum % 10)) % 10
}

function toEan13(code: string): string {
  return code.padStart(13, '0')
}

function invertBits(bits: string): string {
  return [...bits].map((bit) => (bit === '1' ? '0' : '1')).join('')
}

function reverseBits(bits: string): string {
  return [...bits].reverse().join('')
}
