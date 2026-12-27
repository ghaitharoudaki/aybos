// Low-stock tiers (UC-12): how urgent it is to reorder a product.

export function stockLevel(stock, reorderLevel) {
  if (stock <= 0) return 'OUT_OF_STOCK'
  if (stock <= reorderLevel / 2) return 'CRITICAL'
  if (stock <= reorderLevel) return 'LOW'
  return 'HEALTHY'
}
