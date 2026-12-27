// A USB barcode scanner behaves like a very fast keyboard that finishes with Enter. ScanBuffer
// tells a scan apart from a person typing, so a scan is understood wherever the focus is.

const LONGEST_PAUSE_IN_A_SCAN_MS = 50
const SHORTEST_CODE = 6

export class ScanBuffer {
  private code = ''
  private lastKeyAt = -Infinity

  /** Feed it every key press. It returns the code when a scan has just finished. */
  press(key: string, time: number): string | null {
    const isFast = time - this.lastKeyAt <= LONGEST_PAUSE_IN_A_SCAN_MS

    if (key === 'Enter') {
      const isScan = isFast && this.code.length >= SHORTEST_CODE
      const finishedCode = isScan ? this.code : null
      this.reset()
      return finishedCode
    }

    // Keys such as Shift have long names. Real characters are one letter long.
    const isCharacter = key.length === 1
    if (isCharacter) {
      this.code = isFast ? this.code + key : key
      this.lastKeyAt = time
    }
    return null
  }

  private reset() {
    this.code = ''
    this.lastKeyAt = -Infinity
  }
}
