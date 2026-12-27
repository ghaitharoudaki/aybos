// Low-stock alerts (UC-12), the most urgent first.

import { Link } from 'react-router-dom'
import type { PurchaseOrder, StockAlert } from '@/api/types'
import { useUser } from '@/app/session'
import { can } from '@/domain/permissions'
import { daysLeftText, nextStep, type NextStep } from '@/domain/restock'
import { Notice } from '@/ui/Notice'
import { StockTag } from '@/ui/tags'

interface LowStockSectionProps {
  alerts: StockAlert[]
  orders: PurchaseOrder[]
}

export function LowStockSection({ alerts, orders }: LowStockSectionProps) {
  const user = useUser()
  const canOpenProduct = can(user.role, 'stock.view')

  if (alerts.length === 0) {
    return <Notice tone="good">All inventory levels healthy. Zero alerts.</Notice>
  }
  return (
    <section className="panel" aria-label="Low stock">
      <h2 className="px-5 pb-2 pt-4 font-medium text-ink-soft">Low stock</h2>
      <ul className="divide-y divide-rail border-t border-rail">
        {alerts.map((alert) => (
          <li key={alert.productId} className="flex items-center justify-between gap-4 px-5 py-3">
            <div>
              {canOpenProduct ? (
                <Link to={`/inventory/${alert.productId}`} className="text-link">
                  {alert.productName}
                </Link>
              ) : (
                <span className="font-medium">{alert.productName}</span>
              )}
              <p className="text-sm text-ink-soft">{describe(alert, orders)}</p>
            </div>
            <StockTag level={alert.level} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function describe(alert: StockAlert, orders: PurchaseOrder[]): string {
  const { productId, reorderLevel, currentStock, soldPerDay } = alert
  const step = nextStep(productId, reorderLevel, currentStock, orders)
  const timeLeft = currentStock > 0 ? `${daysLeftText(currentStock, soldPerDay)}, ` : ''
  return `${timeLeft}${currentStock} in stock, ${describeStep(step)}`
}

function describeStep(step: NextStep): string {
  if (step.kind === 'on-the-way') return `${step.units} on the way`
  if (step.kind === 'waiting') return `${step.units} waiting for approval`
  return 'nothing ordered'
}
