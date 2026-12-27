// Low-stock tiers (UC-12): how urgent it is to reorder a product.

import type { AlertLevel } from '@/api/types'

export type StockLevel = AlertLevel | 'HEALTHY'

export function stockLevel(stock: number, reorderLevel: number): StockLevel {
  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock <= reorderLevel / 2) return 'CRITICAL'
  if (stock <= reorderLevel) return 'LOW'
  return 'HEALTHY'
}
