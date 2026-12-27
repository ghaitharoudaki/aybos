import type { PurchaseOrder } from '@/api/types'
import { config } from '@/config'
import { formatMoney, times } from '@/domain/money'

/** The products of an order. Used on the order page and on the printed order. */
export function OrderItemsTable(props: { order: PurchaseOrder; showsReceived?: boolean }) {
  const { order, showsReceived } = props
  return (
    <table className="w-full">
      <caption className="sr-only">Products in {order.id}</caption>
      <thead className="border-b border-rail text-sm text-ink-soft">
        <tr>
          <th className="px-2 first:ps-5 last:pe-5 py-2 text-start">Product</th>
          <th className="px-2 first:ps-5 last:pe-5 py-2 text-end">Ordered</th>
          {showsReceived && <th className="px-2 first:ps-5 last:pe-5 py-2 text-end">Received</th>}
          <th className="px-2 first:ps-5 last:pe-5 py-2 text-end max-sm:hidden">Unit cost</th>
          <th className="px-2 first:ps-5 last:pe-5 py-2 text-end">Cost</th>
        </tr>
      </thead>
      <tbody>
        {order.items.map((item) => (
          <tr key={item.productId} className="border-b border-rail">
            <td className="px-2 first:ps-5 last:pe-5 py-2.5">
              <span className="block font-semibold">{item.productName}</span>
              <span className="text-sm text-ink-soft">{item.sku}</span>
            </td>
            <td className="px-2 first:ps-5 last:pe-5 text-end">{item.qty}</td>
            {showsReceived && (
              <td className="px-2 first:ps-5 last:pe-5 text-end">{item.receivedQty}</td>
            )}
            <td className="px-2 first:ps-5 last:pe-5 text-end max-sm:hidden">
              {formatMoney(item.unitCost)}
            </td>
            <td className="px-2 first:ps-5 last:pe-5 text-end">
              {formatMoney(times(item.unitCost, item.qty))}
            </td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" colSpan={2} className="px-2 first:ps-5 last:pe-5 py-3 text-start text-lg">
            Total {config.currency}
          </th>
          <td colSpan={3} className="px-2 first:ps-5 last:pe-5 text-end text-xl font-semibold">
            {formatMoney(order.totalCost)}
          </td>
        </tr>
      </tfoot>
    </table>
  )
}
