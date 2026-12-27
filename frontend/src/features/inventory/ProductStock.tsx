// Everything about the stock of one product: how much, for how long, what is coming, how it sells,
// and the ledger with every change (UC-07).

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMovements, usePurchases } from '@/api/queries'
import type { Product, PurchaseOrder, StockMovement } from '@/api/types'
import { dueText, formatDateTime } from '@/domain/dates'
import { daysLeftText, isOnTheWay, unitsToCome } from '@/domain/restock'
import { stockLevel } from '@/domain/stock'
import { Button } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { PageError, PageLoading } from '@/ui/PageStates'
import { StockBar } from '@/ui/StockBar'
import { StockTag } from '@/ui/tags'
import { MOVEMENT_NAMES } from './movementNames'
import { SalesBars } from './SalesBars'
import { averagePerDay, coverageText, salesPerDay, trendText } from './salesPace'
import { WriteOffDialog } from './WriteOffDialog'

const ledgerColumns: Column<StockMovement>[] = [
  { header: 'Time', cell: (movement) => formatDateTime(movement.createdAt) },
  {
    header: 'What happened',
    cell: (movement) => (
      <>
        <span className="block font-medium">{MOVEMENT_NAMES[movement.type]}</span>
        <span className="text-sm text-ink-soft">{movement.note ?? movement.referenceId}</span>
      </>
    ),
  },
  { header: 'By', hideBelow: 'sm', cell: (movement) => movement.userName },
  {
    header: 'Change',
    isNumber: true,
    cell: (movement) => <Change units={movement.quantityDelta} />,
  },
  {
    header: 'In stock after',
    isNumber: true,
    cell: (movement) => <strong className="font-medium">{movement.balanceAfter}</strong>,
  },
]

export function ProductStock({ product }: { product: Product }) {
  const movements = useMovements(product.id)
  const purchases = usePurchases()
  const [isWritingOff, setIsWritingOff] = useState(false)

  if (movements.isPending || purchases.isPending) return <PageLoading />
  if (movements.isError || purchases.isError) {
    return (
      <PageError
        error={movements.error ?? purchases.error}
        onReload={() => {
          void movements.refetch()
          void purchases.refetch()
        }}
      />
    )
  }

  const { currentStock, reorderLevel } = product
  const soldPerDay = averagePerDay(movements.data)
  const ordersOnTheWay = purchases.data
    .filter((order) => isOnTheWay(order) && unitsToCome(order, product.id) > 0)
    .toSorted((a, b) => a.expectedDate.localeCompare(b.expectedDate))

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold">{product.name}</h2>
          <p className="text-ink-soft">
            {product.sku}, {product.categoryName}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StockTag level={stockLevel(currentStock, reorderLevel)} />
          {currentStock > 0 && (
            <Button onClick={() => setIsWritingOff(true)}>Write off stock</Button>
          )}
        </div>
      </header>

      <section aria-label="Stock">
        <p className="mb-3">
          <span className="text-4xl font-semibold tracking-tight">{currentStock}</span>{' '}
          <span className="text-ink-soft">in stock, reorder at {reorderLevel}</span>
        </p>
        <StockBar stock={currentStock} reorderLevel={reorderLevel} />
        <p className="mt-3">
          <strong className="font-medium">{daysLeftText(currentStock, soldPerDay)}</strong>
          <span className="text-ink-soft"> at {soldPerDay} sold a day. </span>
          <span className="text-ink-soft">
            {coverageText(currentStock, soldPerDay, ordersOnTheWay[0])}
          </span>
        </p>
      </section>

      {ordersOnTheWay.length > 0 && (
        <OrdersOnTheWay orders={ordersOnTheWay} productId={product.id} />
      )}

      <section aria-label="Sales" className="border-t border-rail pt-4">
        <h3 className="mb-2 font-medium">Sold per day, last two weeks</h3>
        <SalesBars days={salesPerDay(movements.data, 14)} />
        <p className="mt-2 text-ink-soft">{trendText(movements.data)}</p>
      </section>

      <section aria-label="Ledger">
        <h3 className="mb-2 font-medium">Every change to the stock</h3>
        <DataTable
          caption="Stock movements, newest first"
          noun="movements"
          query={movements}
          rows={movements.data}
          totalCount={movements.data.length}
          columns={ledgerColumns}
          rowKey={(movement) => movement.id}
          emptyMessage="No recorded inventory movements. The first delivery or sale will appear here."
        />
      </section>

      {isWritingOff && <WriteOffDialog product={product} onClose={() => setIsWritingOff(false)} />}
    </div>
  )
}

function OrdersOnTheWay(props: { orders: PurchaseOrder[]; productId: string }) {
  return (
    <section aria-label="On the way" className="border-t border-rail pt-4">
      <h3 className="mb-2 font-medium">On the way</h3>
      <ul className="space-y-2">
        {props.orders.map((order) => (
          <li
            key={order.id}
            className="flex flex-wrap items-baseline justify-between gap-x-4 rounded-md border border-rail px-4 py-2"
          >
            <span>
              <Link to={`/purchases/${order.id}`} className="text-link">
                {order.id}
              </Link>{' '}
              from {order.supplierName}
            </span>
            <span className="text-ink-soft">
              {unitsToCome(order, props.productId)} units, {dueText(order.expectedDate)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Change({ units }: { units: number }) {
  const isIncrease = units > 0
  return (
    <span className={isIncrease ? 'font-medium text-ok' : ''}>
      {isIncrease ? '+' : '−'}
      {Math.abs(units)}
    </span>
  )
}
