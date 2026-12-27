// Small labels for a state. The words carry the meaning, the colour only helps to scan a list.

import type { PurchaseStatus } from '@/api/types'
import type { StockLevel } from '@/domain/stock'

function Tag({ text, colours }: { text: string; colours: string }) {
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-sm px-2 text-sm font-semibold ${colours}`}
    >
      {text}
    </span>
  )
}

const STOCK_TAGS: Record<StockLevel, [text: string, colours: string]> = {
  HEALTHY: ['Healthy', 'bg-ok-wash text-ok'],
  LOW: ['Low', 'bg-low-wash text-low'],
  CRITICAL: ['Critical', 'bg-low-solid text-white'],
  OUT_OF_STOCK: ['Out of stock', 'bg-out text-white'],
}

export const stockLevelName = (level: StockLevel) => STOCK_TAGS[level][0]

export function StockTag({ level }: { level: StockLevel }) {
  const [text, colours] = STOCK_TAGS[level]
  return <Tag text={text} colours={colours} />
}

const ORDER_TAGS: Record<PurchaseStatus, [text: string, colours: string]> = {
  DRAFT: ['Draft', 'bg-floor text-ink'],
  PENDING: ['Waiting for approval', 'bg-low-wash text-low'],
  ISSUED: ['Issued', 'bg-berry-wash text-berry-deep'],
  PARTIALLY_RECEIVED: ['Partly received', 'bg-berry-wash text-berry-deep'],
  COMPLETED: ['Completed', 'bg-ok-wash text-ok'],
  REJECTED: ['Rejected', 'bg-out-wash text-out'],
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
    <Tag text="Active" colours="bg-ok-wash text-ok" />
  ) : (
    <Tag text={inactiveText} colours="bg-floor text-ink-soft" />
  )
}
