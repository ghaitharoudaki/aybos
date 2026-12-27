/** A random key that identifies one sale, see api.checkout. */
export function createSaleKey(): string {
  // crypto.randomUUID is missing on plain http pages, which a store network often uses.
  const randomBytes = crypto.getRandomValues(new Uint8Array(16))
  return Array.from(randomBytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}
