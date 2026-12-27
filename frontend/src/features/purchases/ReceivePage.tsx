// Checking a delivery against its order (UC-11). What is confirmed here goes straight into stock.

import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '@/api/client'
import { usePurchase, useSave } from '@/api/queries'
import type { PurchaseItem, PurchaseOrder } from '@/api/types'
import { useUser } from '@/app/session'
import { parseUnits } from '@/domain/money'
import { can } from '@/domain/permissions'
import { overDelivered } from '@/domain/purchasing'
import { isOnTheWay } from '@/domain/restock'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'

export function ReceivePage() {
  const { purchaseId = '' } = useParams()
  const purchase = usePurchase(purchaseId)
  if (purchase.isPending) return <PageLoading />
  if (purchase.isError) {
    return <PageError error={purchase.error} onReload={() => purchase.refetch()} />
  }

  const order = purchase.data
  return (
    <>
      <PageHeader
        backTo={{ path: `/purchases/${order.id}`, label: order.id }}
        title="Record delivery"
        detail={`${order.id} from ${order.supplierName}`}
      />
      {isOnTheWay(order) ? (
        <DeliveryForm order={order} />
      ) : (
        <Notice tone="info">This order is not waiting for a delivery.</Notice>
      )}
    </>
  )
}

function DeliveryForm({ order }: { order: PurchaseOrder }) {
  const user = useUser()
  const isManager = can(user.role, 'purchase.decide')
  const navigate = useNavigate()
  const showToast = useToast()
  const [isSignedOff, setIsSignedOff] = useState(false)
  const receive = useSave((items: { productId: string; receivedQty: number }[]) =>
    api.receivePurchase(order.id, items, isSignedOff),
  )

  const form = useForm({
    // One field per product, named after the product's id.
    initial: Object.fromEntries(order.items.map((item) => [item.productId, ''])),
    validate: (values) =>
      Object.fromEntries(
        order.items.map((item) => {
          const isNumber = parseUnits(values[item.productId] ?? '') !== null
          return [item.productId, isNumber ? undefined : 'Enter what arrived, or 0 if nothing did.']
        }),
      ),
    onSubmit: async (values) => {
      if (hasExtraUnits && !isSignedOff) return // the notice below explains what to do
      const saved = await receive.mutateAsync(
        order.items.map((item) => ({
          productId: item.productId,
          receivedQty: parseUnits(values[item.productId]!)!,
        })),
      )
      showToast(`Delivery recorded as ${saved.goodsReceivedNotes.at(-1)!.id}. Stock is updated.`)
      navigate(`/purchases/${order.id}`)
    },
  })

  const unitsOf = (item: PurchaseItem) => parseUnits(form.values[item.productId] ?? '') ?? 0
  const overDeliveredItems = order.items.filter((item) =>
    overDelivered(item.qty, item.receivedQty + unitsOf(item)),
  )
  const hasExtraUnits = overDeliveredItems.length > 0

  return (
    <form noValidate onSubmit={form.submit} className="max-w-3xl space-y-5 panel p-5">
      {form.formError && <Notice tone="error">{form.formError}</Notice>}
      <p>Count the goods and enter what really arrived, not what the delivery note says.</p>
      <ul className="divide-y divide-rail">
        {order.items.map((item) => (
          <li key={item.productId} className="grid items-start gap-3 py-4 sm:grid-cols-[1fr_16rem]">
            <div>
              <p className="text-lg font-semibold">{item.productName}</p>
              <p className="text-ink-soft">
                {item.qty} ordered
                {item.receivedQty > 0 && `, ${item.receivedQty} already received`}
              </p>
            </div>
            <TextField
              label={`${item.productName}, units received`}
              inputMode="numeric"
              {...form.field(item.productId)}
            />
          </li>
        ))}
      </ul>
      {hasExtraUnits && (
        <Notice tone="warning">
          <p className="font-semibold">
            More than 10% above the order:{' '}
            {overDeliveredItems.map((item) => item.productName).join(', ')}.
          </p>
          {isManager ? (
            <label className="mt-2 flex items-center gap-3">
              <input
                type="checkbox"
                className="h-5 w-5 accent-berry"
                checked={isSignedOff}
                onChange={(event) => setIsSignedOff(event.target.checked)}
              />
              I accept the extra units for the store.
            </label>
          ) : (
            <p>
              A manager must sign in and record it. You can also enter only the ordered quantity and
              send the rest back.
            </p>
          )}
        </Notice>
      )}
      <div className="flex justify-end">
        <Button type="submit" look="primary" isBusy={form.isSubmitting}>
          Record delivery
        </Button>
      </div>
    </form>
  )
}
