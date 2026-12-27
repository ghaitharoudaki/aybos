// Finding a product at the till without its barcode.

import type { ProductOnSale } from '@/api/types'
import { matchesSearch } from '@/ui/useFilters'

/** An empty search or category leaves that filter out. */
export function findProducts(products: ProductOnSale[], search: string, category: string) {
  return products.filter(({ name, sku, categoryName }) => {
    const isWantedCategory = !category || categoryName === category
    return isWantedCategory && matchesSearch(search, name, sku)
  })
}

/** Digits are always a barcode. They have to match exactly, so half a scan never adds a guess. */
export const isBarcodeText = (text: string) => /^\d+$/.test(text.trim())

export function isSku(products: ProductOnSale[], text: string): boolean {
  return products.some((product) => product.sku.toLowerCase() === text.toLowerCase())
}

export function categoriesOf(products: ProductOnSale[]): string[] {
  return [...new Set(products.map((product) => product.categoryName))].toSorted()
}
