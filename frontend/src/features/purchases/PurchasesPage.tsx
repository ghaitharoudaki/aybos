// Purchasing at a glance (UC-10): what to order next, what waits for approval, and every order.

import { Link } from 'react-router-dom'
import { useLowStock, usePurchases } from '@/api/queries'
import type { PurchaseOrder, PurchaseStatus, StockAlert } from '@/api/types'
import { useUser } from '@/app/session'
import { config } from '@/config'
import { formatDay, todayText } from '@/domain/dates'
import { formatMoney, sum } from '@/domain/money'
import { can } from '@/domain/permissions'
import { isOnTheWay, nextStep } from '@/domain/restock'
import { buttonClasses } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { Figures } from '@/ui/Figures'
import { SelectField, TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { OrderTag, orderStatusName } from '@/ui/tags'
import { Toolbar } from '@/ui/Toolbar'
import { matchesSearch, useFilters } from '@/ui/useFilters'
import { ApprovalPreview } from './ApprovalPreview'
import { Worklist } from './Worklist'

const STATUSES: PurchaseStatus[] = [
  'DRAFT',
  'PENDING',
  'ISSUED',
  'PARTIALLY_RECEIVED',
  'COMPLETED',
  'REJECTED',
]

const columns: Column<PurchaseOrder>[] = [
  {
    header: 'Order',
    cell: (order) => (
      <Link to={`/purchases/${order.id}`} className="text-link">
        {order.id}
      </Link>
    ),
  },
  {
    header: 'Supplier',
    sortBy: (order) => order.supplierName,
    cell: (order) => order.supplierName,
  },
  {
    header: 'Expected',
    hideBelow: 'sm',
    sortBy: (order) => order.expectedDate,
    cell: (order) => formatDay(order.expectedDate),
  },
  {
    header: 'Total',
    isNumber: true,
    hideBelow: 'sm',
    sortBy: (order) => order.totalCost,
    cell: (order) => formatMoney(order.totalCost),
  },
  { header: 'Status', cell: (order) => <OrderTag status={order.status} /> },
]

export function PurchasesPage() {
  const user = useUser()
  const purchases = usePurchases()
  const { filter, setFilter, resetFilters } = useFilters()

  const allOrders = purchases.data ?? []
  const visibleOrders = allOrders.filter((order) => {
    const isWantedStatus = !filter('status') || order.status === filter('status')
    return isWantedStatus && matchesSearch(filter('search'), order.id, order.supplierName)
  })

  const canCreate = can(user.role, 'purchase.create')

  return (
    <>
      <PageHeader
        title="Purchase orders"
        actions={
          canCreate && (
            <Link to="/purchases/new" className={buttonClasses('primary')}>
              New purchase order
            </Link>
          )
        }
      />
      {canCreate && purchases.data && <PurchasingOverview orders={purchases.data} />}
      {canCreate && <h2 className="mb-3 text-lg font-semibold">All orders</h2>}
      <Toolbar>
        <TextField
          label="Search orders"
          type="search"
          placeholder="Order number or supplier"
          value={filter('search')}
          onChange={(event) => setFilter('search', event.target.value)}
        />
        <SelectField
          label="Status"
          value={filter('status')}
          onChange={(event) => setFilter('status', event.target.value)}
        >
          <option value="">All</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {orderStatusName(status)}
            </option>
          ))}
        </SelectField>
      </Toolbar>
      <DataTable
        caption="Purchase orders, newest first"
        noun="orders"
        query={purchases}
        rows={visibleOrders}
        totalCount={allOrders.length}
        columns={columns}
        rowKey={(order) => order.id}
        emptyMessage="No purchase orders yet."
        onResetFilters={resetFilters}
      />
    </>
  )
}

/** The upper half of the page, for the people who order and approve. */
function PurchasingOverview({ orders }: { orders: PurchaseOrder[] }) {
  const alerts = useLowStock()
  if (!alerts.data) return null

  const waiting = orders.filter((order) => order.status === 'PENDING')
  return (
    <div className="mb-8 space-y-6">
      <PurchasingFigures orders={orders} alerts={alerts.data} />
      <div className="grid items-start gap-6 *:min-w-0 xl:grid-cols-[1.35fr_1fr]">
        <Worklist alerts={alerts.data} orders={orders} />
        <ApprovalPreview orders={waiting} />
      </div>
    </div>
  )
}

function PurchasingFigures(props: { orders: PurchaseOrder[]; alerts: StockAlert[] }) {
  const { orders, alerts } = props
  const waiting = orders.filter((order) => order.status === 'PENDING')
  const onTheWay = orders.filter(isOnTheWay)
  const late = onTheWay.filter((order) => order.expectedDate < todayText())
  const toOrder = alerts.filter((alert) => {
    const { productId, reorderLevel, currentStock } = alert
    return nextStep(productId, reorderLevel, currentStock, orders).kind === 'order'
  })
  const valueWaiting = sum(waiting.map((order) => order.totalCost))

  return (
    <Figures
      figures={[
        {
          label: 'Ready to order',
          value: toOrder.length,
          meaning: 'products are low and on no order',
        },
        {
          label: 'Waiting for approval',
          value: waiting.length,
          meaning: `worth ${formatMoney(valueWaiting)} ${config.currency}`,
        },
        {
          label: 'On the way',
          value: onTheWay.length,
          meaning: late.length === 0 ? 'none is late' : `${late.length} late`,
        },
        {
          label: 'Out of stock',
          value: alerts.filter((alert) => alert.level === 'OUT_OF_STOCK').length,
          meaning: 'products cannot be sold now',
        },
      ]}
    />
  )
}
