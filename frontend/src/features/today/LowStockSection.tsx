// Low-stock alerts (UC-12), the most urgent first.

import { Link } from 'react-router-dom'
import { useLowStock } from '@/api/queries'
import type { AlertLevel, StockAlert } from '@/api/types'
import { useUser } from '@/app/session'
import { can } from '@/domain/permissions'
import { Notice } from '@/ui/Notice'
import { PageError, PageLoading } from '@/ui/PageStates'
import { StockTag } from '@/ui/tags'

const BAR_COLOURS: Record<AlertLevel, string> = {
  OUT_OF_STOCK: 'bg-out',
  CRITICAL: 'bg-low-solid',
  LOW: 'bg-low-solid/50',
}

export function LowStockSection() {
  const alerts = useLowStock()
  const user = useUser()
  const canOrder = can(user.role, 'purchase.create')

  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">Needs reordering</h2>
      {alerts.isPending && <PageLoading />}
      {alerts.isError && <PageError error={alerts.error} onReload={() => alerts.refetch()} />}
      {alerts.data?.length === 0 && (
        <Notice tone="good">All inventory levels healthy. Zero alerts.</Notice>
      )}
      {alerts.data && alerts.data.length > 0 && (
        <div className="rounded-md bg-sheet">
          <table className="w-full">
            <thead className="border-b-2 border-ink text-sm">
              <tr>
                <th className="px-4 py-2 text-start">Product</th>
                <th className="px-4 py-2 text-start">Level</th>
                <th className="px-4 py-2 text-start max-sm:hidden">In stock, of reorder level</th>
                {canOrder && <th className="px-4 py-2 text-start">Action</th>}
              </tr>
            </thead>
            <tbody>
              {alerts.data.map((alert) => (
                <tr key={alert.productId} className="border-b border-rail last:border-0">
                  <td className="px-4 py-2.5 font-semibold">{alert.productName}</td>
                  <td className="px-4">
                    <StockTag level={alert.level} />
                  </td>
                  <td className="px-4 max-sm:hidden">
                    <StockBar alert={alert} />
                  </td>
                  {canOrder && (
                    <td className="px-4">
                      <Link
                        to={`/purchases/new?product=${alert.productId}`}
                        aria-label={`Order ${alert.productName}`}
                        className="font-semibold text-berry underline underline-offset-4"
                      >
                        Order
                      </Link>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

/** How full the shelf is, compared with the level at which it should be refilled. */
function StockBar({ alert }: { alert: StockAlert }) {
  const percent = (alert.currentStock / alert.reorderLevel) * 100
  return (
    <div className="flex items-center gap-3">
      <span className="w-16 whitespace-nowrap text-end">
        <strong>{alert.currentStock}</strong> of {alert.reorderLevel}
      </span>
      <span aria-hidden className="h-2 w-28 overflow-hidden rounded-sm bg-floor">
        <span
          className={`block h-full rounded-e ${BAR_COLOURS[alert.level]}`}
          style={{ width: `${percent}%` }}
        />
      </span>
    </div>
  )
}
