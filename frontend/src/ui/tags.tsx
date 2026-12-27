// Small labels for a state. The words carry the meaning, the colour only helps to scan a list.

import type { PurchaseStatus } from '@/api/types'
import type { StockLevel } from '@/domain/stock'

function Tag({ text, colours }: { text: string; colours: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 text-sm font-medium ${colours}`}
    >
      <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-current" />
      {text}
    </span>
  )
}

const GREEN = 'border-ok/30 bg-ok-wash text-ok'
const AMBER = 'border-low/30 bg-low-wash text-low'
const ORANGE = 'border-critical/30 bg-critical-wash text-critical'
const RED = 'border-out/30 bg-out-wash text-out'
const BLUE = 'border-berry/30 bg-berry-wash text-berry-deep'
const PLAIN = 'border-rail bg-floor text-ink-soft'

const STOCK_TAGS: Record<StockLevel, [text: string, colours: string]> = {
  HEALTHY: ['Healthy', GREEN],
  LOW: ['Low', AMBER],
  CRITICAL: ['Critical', ORANGE],
  OUT_OF_STOCK: ['Out of stock', RED],
}

export const stockLevelName = (level: StockLevel) => STOCK_TAGS[level][0]

export function StockTag({ level }: { level: StockLevel }) {
  const [text, colours] = STOCK_TAGS[level]
  return <Tag text={text} colours={colours} />
}

const ORDER_TAGS: Record<PurchaseStatus, [text: string, colours: string]> = {
  DRAFT: ['Draft', PLAIN],
  PENDING: ['Waiting for approval', AMBER],
  ISSUED: ['Issued', BLUE],
  PARTIALLY_RECEIVED: ['Partly received', BLUE],
  COMPLETED: ['Completed', GREEN],
  REJECTED: ['Rejected', RED],
}

export const orderStatusName = (status: PurchaseStatus) => ORDER_TAGS[status][0]

export function OrderTag({ status }: { status: PurchaseStatus }) {
  const [text, colours] = ORDER_TAGS[status]
  return <Tag text={text} colours={colours} />
}

export function ActiveTag({
  isActive,
  inactiveText = 'Inactive',
}: {
  isActive: boolean
  inactiveText?: string
}) {
  return isActive ? (
    <Tag text="Active" colours={GREEN} />
  ) : (
    <Tag text={inactiveText} colours={PLAIN} />
  )
}
