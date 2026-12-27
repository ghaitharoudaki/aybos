// Finding a product at the till without its barcode.

import { matchesSearch } from '@/ui/useFilters'

/** An empty search or category leaves that filter out. */
export function findProducts(products, search, category) {
  return products.filter(({ name, sku, categoryName }) => {
    const isWantedCategory = !category || categoryName === category
    return isWantedCategory && matchesSearch(search, name, sku)
  })
}

/** Digits are always a barcode. They have to match exactly, so half a scan never adds a guess. */
export const isBarcodeText = (text) => /^\d+$/.test(text.trim())

export function isSku(products, text) {
  return products.some((product) => product.sku.toLowerCase() === text.toLowerCase())
}

export function categoriesOf(products) {
  const names = products.map((product) => product.categoryName)
  // A Set keeps every name only once.
  return [...new Set(names)].sort()
}
