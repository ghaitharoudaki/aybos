import { stockLevel, type StockLevel } from '@/domain/stock'

const COLOURS: Record<StockLevel, string> = {
  OUT_OF_STOCK: 'bg-out',
  CRITICAL: 'bg-critical-solid',
  LOW: 'bg-low-solid',
  HEALTHY: 'bg-ok',
}

/** How full the shelf is. The mark in the middle is the level at which to reorder. */
export function StockBar({ stock, reorderLevel }: { stock: number; reorderLevel: number }) {
  const fullShelf = Math.max(reorderLevel * 2, 1)
  const percent = Math.min(100, (stock / fullShelf) * 100)
  return (
    <span aria-hidden className="relative block h-1.5 w-full rounded-sm bg-side">
      <span
        className={`block h-full rounded-sm ${COLOURS[stockLevel(stock, reorderLevel)]}`}
        style={{ width: `${percent}%` }}
      />
      <span className="absolute inset-y-[-3px] start-1/2 w-px bg-ink-soft" />
    </span>
  )
}
