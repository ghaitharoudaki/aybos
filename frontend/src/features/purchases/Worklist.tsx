// What should be ordered next, the most urgent first. Products that are already on an open order
// say so, so that nobody orders them twice.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { PurchaseOrder, StockAlert } from '@/api/types'
import { dueText } from '@/domain/dates'
import { daysLeftText, nextStep, type NextStep } from '@/domain/restock'
import { buttonClasses } from '@/ui/Button'
import { Notice } from '@/ui/Notice'
import { newOrderPath } from './newOrderPath'

interface WorklistProps {
  alerts: StockAlert[]
  orders: PurchaseOrder[]
}

export function Worklist({ alerts, orders }: WorklistProps) {
  const [chosenIds, setChosenIds] = useState<string[]>([])
  const outOfStock = alerts.filter((alert) => alert.level === 'OUT_OF_STOCK')
  const runningLow = alerts.filter((alert) => alert.level !== 'OUT_OF_STOCK')

  function toggle(productId: string) {
    const isChosen = chosenIds.includes(productId)
    setChosenIds(isChosen ? chosenIds.filter((id) => id !== productId) : [...chosenIds, productId])
  }

  if (alerts.length === 0) {
    return <Notice tone="good">Every shelf is above its reorder level. Nothing to order.</Notice>
  }
  return (
    <section aria-label="Reorder worklist" className="panel">
      <div className="flex min-h-16 flex-wrap items-center justify-between gap-3 px-5 py-3">
        <div>
          <h2 className="text-lg font-semibold">Reorder worklist</h2>
          <p className="text-sm text-ink-soft">
            Days left follow the average sales of the last four weeks.
          </p>
        </div>
        {chosenIds.length > 0 && (
          <Link to={newOrderPath(chosenIds)} className={buttonClasses('primary')}>
            Write order for {chosenIds.length} {chosenIds.length === 1 ? 'product' : 'products'}
          </Link>
        )}
      </div>
      {[
        { title: 'Out of stock', dot: 'bg-out', group: outOfStock },
        { title: 'Running low', dot: 'bg-low-solid', group: runningLow },
      ]
        .filter(({ group }) => group.length > 0)
        .map(({ title, dot, group }) => (
          <div key={title}>
            <h3 className="flex items-center gap-2 border-y border-rail bg-floor px-5 py-1.5 text-sm font-medium">
              <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${dot}`} />
              {title} <span className="text-ink-soft">{group.length}</span>
            </h3>
            <ul className="divide-y divide-rail">
              {group.map((alert) => (
                <WorklistRow
                  key={alert.productId}
                  alert={alert}
                  orders={orders}
                  isChosen={chosenIds.includes(alert.productId)}
                  onToggle={() => toggle(alert.productId)}
                />
              ))}
            </ul>
          </div>
        ))}
    </section>
  )
}

interface WorklistRowProps {
  alert: StockAlert
  orders: PurchaseOrder[]
  isChosen: boolean
  onToggle: () => void
}

function WorklistRow({ alert, orders, isChosen, onToggle }: WorklistRowProps) {
  const { productName, currentStock, soldPerDay, reorderLevel } = alert
  const step = nextStep(alert.productId, reorderLevel, currentStock, orders)
  const isOut = currentStock === 0
  return (
    <li
      aria-label={productName}
      className={`grid items-center gap-x-4 gap-y-1 px-5 py-3 sm:grid-cols-[1.25rem_1.6fr_1fr_1.3fr] ${isChosen ? 'bg-berry-wash' : ''}`}
    >
      <span className="max-sm:order-last">
        {step.kind === 'order' && (
          <input
            type="checkbox"
            aria-label={`Order ${productName}`}
            checked={isChosen}
            onChange={onToggle}
            className="h-5 w-5 accent-berry"
          />
        )}
      </span>
      <div>
        <p className="font-medium">{productName}</p>
        <p className="text-sm text-ink-soft">
          {currentStock} in stock, sells {soldPerDay} a day
        </p>
      </div>
      <p className={`font-medium ${isOut ? 'text-out' : 'text-critical'}`}>
        {daysLeftText(currentStock, soldPerDay)}
      </p>
      <StepText step={step} reorderLevel={reorderLevel} />
    </li>
  )
}

function StepText({ step, reorderLevel }: { step: NextStep; reorderLevel: number }) {
  if (step.kind === 'order') {
    return (
      <div>
        <p className="font-medium">Order {step.units}</p>
        <p className="text-sm text-ink-soft">fills the shelf to {reorderLevel * 2}</p>
      </div>
    )
  }
  const isComing = step.kind === 'on-the-way'
  return (
    <div>
      <p className="font-medium">
        {step.units} {isComing ? 'on the way' : 'waiting for approval'}
      </p>
      <p className="text-sm text-ink-soft">
        <Link to={`/purchases/${step.order.id}`} className="text-link">
          {step.order.id}
        </Link>
        , {dueText(step.order.expectedDate)}
      </p>
    </div>
  )
}
