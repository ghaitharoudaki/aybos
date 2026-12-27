// The first page of the day. Each role sees only what it has to act on.

import { Link } from 'react-router-dom'
import { useDailyReport, usePurchases } from '@/api/queries'
import type { PurchaseOrder } from '@/api/types'
import { useUser } from '@/app/session'
import { config } from '@/config'
import { formatDay, todayText } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { canReceive } from '@/domain/purchasing'
import { TenderSplit } from '@/features/reports/TenderSplit'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { LowStockSection } from './LowStockSection'

export function TodayPage() {
  const { role } = useUser()
  return (
    <>
      <PageHeader title="Today" detail={formatDay(todayText())} />
      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <LowStockSection />
        <div className="space-y-6">
          {can(role, 'report.view') && <SalesToday />}
          {can(role, 'purchase.decide') && (
            <OrderList
              title="Waiting for your approval"
              emptyText="No order is waiting for you."
              isWanted={(order) => order.status === 'PENDING'}
            />
          )}
          {can(role, 'purchase.create') && !can(role, 'purchase.decide') && (
            <OrderList
              title="Your drafts"
              emptyText="No order is left as a draft."
              isWanted={(order) => order.status === 'DRAFT'}
            />
          )}
          <OrderList
            title="Deliveries to expect"
            emptyText="No delivery is on its way."
            isWanted={(order) => canReceive(order.status)}
          />
        </div>
      </div>
    </>
  )
}

function SalesToday() {
  const report = useDailyReport(todayText())
  if (report.isPending) return <PageLoading />
  if (report.isError) return <PageError error={report.error} onReload={() => report.refetch()} />

  const { revenue, count } = report.data
  return (
    <section className="rounded-md bg-sheet p-5">
      <h2 className="text-lg font-bold">Sales today</h2>
      {count === 0 ? (
        <p>No sales yet. The first receipt will show up here.</p>
      ) : (
        <>
          <p className="mb-4">
            <span className="text-4xl font-extrabold">{formatMoney(revenue)}</span>{' '}
            {config.currency} from {count} sales
          </p>
          <TenderSplit report={report.data} />
        </>
      )}
      <Link
        to="/reports"
        className="mt-4 inline-block font-semibold text-berry underline underline-offset-4"
      >
        Open the daily report
      </Link>
    </section>
  )
}

interface OrderListProps {
  title: string
  emptyText: string
  isWanted: (order: PurchaseOrder) => boolean
}

function OrderList({ title, emptyText, isWanted }: OrderListProps) {
  const purchases = usePurchases()
  if (purchases.isPending) return <PageLoading />
  if (purchases.isError) {
    return <PageError error={purchases.error} onReload={() => purchases.refetch()} />
  }

  const orders = purchases.data
    .filter(isWanted)
    .toSorted((a, b) => a.expectedDate.localeCompare(b.expectedDate))

  return (
    <section className="rounded-md bg-sheet p-5">
      <h2 className="text-lg font-bold">{title}</h2>
      {orders.length === 0 && <p className="text-ink-soft">{emptyText}</p>}
      <ul className="divide-y divide-rail">
        {orders.map((order) => (
          <li key={order.id} className="flex items-baseline justify-between gap-4 py-2">
            <span>
              <Link
                to={`/purchases/${order.id}`}
                className="font-semibold text-berry underline underline-offset-4"
              >
                {order.id}
              </Link>
              <span className="block text-sm text-ink-soft">{order.supplierName}</span>
            </span>
            <span className="whitespace-nowrap">{formatDay(order.expectedDate)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
