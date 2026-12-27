// The orders that wait for a manager, one at a time and laid out like the paper that will be sent.
// The checks beside it answer what a manager would otherwise have to look up.

import { Check, ChevronLeft, ChevronRight, TriangleAlert } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useProducts, useSuppliers } from '@/api/queries'
import type { Product, PurchaseOrder } from '@/api/types'
import { useUser } from '@/app/session'
import { formatDay } from '@/domain/dates'
import { can } from '@/domain/permissions'
import { OrderDecision } from './OrderDecision'
import { OrderItemsTable } from './OrderItemsTable'

export function ApprovalPreview({ orders }: { orders: PurchaseOrder[] }) {
  const user = useUser()
  const [requestedIndex, setRequestedIndex] = useState(0)
  const canDecide = can(user.role, 'purchase.decide')

  if (orders.length === 0) return null
  // After an approval the list is one shorter, so the index may point past its end.
  const index = Math.min(requestedIndex, orders.length - 1)
  const order = orders[index]!

  return (
    <section aria-label="Waiting for approval" className="panel">
      <header className="flex items-start justify-between gap-4 px-5 pt-4">
        <div>
          <p className="text-sm text-ink-soft">
            <Link to={`/purchases/${order.id}`} className="text-link">
              {order.id}
            </Link>{' '}
            waits for approval
          </p>
          <h2 className="mt-1 text-lg font-semibold">{order.supplierName}</h2>
          <p className="text-sm text-ink-soft">
            Written by {order.createdBy}, wanted by {formatDay(order.expectedDate)}
          </p>
        </div>
        {orders.length > 1 && (
          <div className="flex items-center gap-1">
            <PagerButton
              label="Previous order"
              isPossible={index > 0}
              onClick={() => setRequestedIndex(index - 1)}
            >
              <ChevronLeft aria-hidden size={18} className="rtl:rotate-180" />
            </PagerButton>
            <span className="text-sm">
              {index + 1} of {orders.length}
            </span>
            <PagerButton
              label="Next order"
              isPossible={index < orders.length - 1}
              onClick={() => setRequestedIndex(index + 1)}
            >
              <ChevronRight aria-hidden size={18} className="rtl:rotate-180" />
            </PagerButton>
          </div>
        )}
      </header>
      <div className="mt-3 border-t border-rail">
        <OrderItemsTable order={order} />
      </div>
      <OrderChecks order={order} />
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-rail px-5 py-4">
        <p className="min-w-40 flex-1 text-sm text-ink-soft">
          {order.supplierName} gets nothing until {canDecide ? 'you approve' : 'a manager approves'}
          .
        </p>
        {canDecide && (
          <div className="flex gap-2">
            <OrderDecision key={order.id} order={order} />
          </div>
        )}
      </footer>
    </section>
  )
}

function OrderChecks({ order }: { order: PurchaseOrder }) {
  const products = useProducts()
  const suppliers = useSuppliers()
  if (!products.data || !suppliers.data) return null

  const supplier = suppliers.data.find((candidate) => candidate.id === order.supplierId)
  const isActive = supplier?.status === 'ACTIVE'
  const highPrices = countPricesAboveUsual(order, products.data)
  const priceText = highPrices === 1 ? '1 price above usual' : `${highPrices} prices above usual`

  return (
    <ul className="flex flex-wrap gap-2 px-5 pb-4">
      <CheckResult isGood={isActive}>
        {isActive ? 'Active supplier' : 'Supplier is inactive'}
      </CheckResult>
      <CheckResult isGood={highPrices === 0}>
        {highPrices === 0 ? 'Usual prices' : priceText}
      </CheckResult>
    </ul>
  )
}

/** The usual price is the cost price that the catalogue holds for the product. */
function countPricesAboveUsual(order: PurchaseOrder, products: Product[]): number {
  return order.items.filter((item) => {
    const product = products.find((candidate) => candidate.id === item.productId)
    return product !== undefined && item.unitCost > product.costPrice
  }).length
}

function CheckResult({ isGood, children }: { isGood: boolean; children: ReactNode }) {
  const Icon = isGood ? Check : TriangleAlert
  const colours = isGood ? 'border-ok/30 bg-ok-wash text-ok' : 'border-low/40 bg-low-wash text-low'
  return (
    <li
      className={`flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-sm font-medium ${colours}`}
    >
      <Icon aria-hidden size={14} />
      {children}
    </li>
  )
}

interface PagerButtonProps {
  label: string
  isPossible: boolean
  onClick: () => void
  children: ReactNode
}

function PagerButton({ label, isPossible, onClick, children }: PagerButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!isPossible}
      onClick={onClick}
      className="grid h-8 w-8 place-items-center rounded-md border border-rail disabled:opacity-40"
    >
      {children}
    </button>
  )
}
