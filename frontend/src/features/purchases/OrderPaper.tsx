import type { PurchaseOrder } from '@/api/types'
import { config } from '@/config'
import { formatDateTime, formatDay } from '@/domain/dates'
import { OrderItemsTable } from './OrderItemsTable'

/** The purchase order as it is printed and sent to the supplier. */
export function OrderPaper({ order }: { order: PurchaseOrder }) {
  return (
    <div className="bg-white text-black">
      <p className="text-xl font-semibold">{config.storeName}</p>
      <h1 className="mt-6 text-2xl font-semibold">Purchase order {order.id}</h1>
      <p>To: {order.supplierName}</p>
      <p>Ordered: {formatDateTime(order.createdAt)}</p>
      <p className="mb-6">Please deliver on: {formatDay(order.expectedDate)}</p>
      <OrderItemsTable order={order} />
      <p className="mt-10">Approved by {order.decidedBy}</p>
    </div>
  )
}
