// All purchase orders, newest first (UC-10).

import { Link } from 'react-router-dom'
import { usePurchases } from '@/api/queries'
import type { PurchaseOrder, PurchaseStatus } from '@/api/types'
import { useUser } from '@/app/session'
import { formatDay } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { buttonClasses } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { SelectField, TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { OrderTag, orderStatusName } from '@/ui/tags'
import { Toolbar } from '@/ui/Toolbar'
import { matchesSearch, useFilters } from '@/ui/useFilters'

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
      <Link
        to={`/purchases/${order.id}`}
        className="font-semibold text-berry underline underline-offset-4"
      >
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

  return (
    <>
      <PageHeader
        title="Purchase orders"
        actions={
          can(user.role, 'purchase.create') && (
            <Link to="/purchases/new" className={buttonClasses('primary')}>
              New purchase order
            </Link>
          )
        }
      />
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
