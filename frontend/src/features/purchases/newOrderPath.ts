/** The address of a new order that already contains these products. */
export function newOrderPath(productIds: string[]): string {
  const query = new URLSearchParams(productIds.map((id) => ['product', id]))
  return `/purchases/new?${query}`
}
