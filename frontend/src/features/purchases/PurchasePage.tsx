// One purchase order: where it stands, what was ordered, what arrived, and what can be done next.

import { Link, useParams } from 'react-router-dom'
import { api } from '@/api/client'
import { usePurchase, useSave } from '@/api/queries'
import type { GoodsReceivedNote, PurchaseOrder } from '@/api/types'
import { useUser } from '@/app/session'
import { formatDateTime, formatDay } from '@/domain/dates'
import { can } from '@/domain/permissions'
import { canReceive } from '@/domain/purchasing'
import { Button, buttonClasses } from '@/ui/Button'
import { Notice } from '@/ui/Notice'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { OrderTag } from '@/ui/tags'
import { useErrorToast, useToast } from '@/ui/toasts'
import { usePrint } from '@/ui/usePrint'
import { OrderDecision } from './OrderDecision'
import { OrderItemsTable } from './OrderItemsTable'
import { OrderPaper } from './OrderPaper'

export function PurchasePage() {
  const { purchaseId = '' } = useParams()
  const purchase = usePurchase(purchaseId)
  if (purchase.isPending) return <PageLoading />
  if (purchase.isError) {
    return <PageError error={purchase.error} onReload={() => purchase.refetch()} />
  }
  return <OrderDetails order={purchase.data} />
}

function OrderDetails({ order }: { order: PurchaseOrder }) {
  const wasDelivered = order.goodsReceivedNotes.length > 0
  return (
    <>
      <PageHeader
        backTo={{ path: '/purchases', label: 'Purchase orders' }}
        title={order.id}
        detail={
          <span className="flex flex-wrap items-center gap-3">
            <span>
              {order.supplierName}, expected {formatDay(order.expectedDate)}
            </span>
            <OrderTag status={order.status} />
          </span>
        }
        actions={<OrderActions order={order} />}
      />
      <div className="max-w-4xl space-y-6">
        <OrderHistory order={order} />
        <div className="rounded-md bg-sheet">
          <OrderItemsTable order={order} showsReceived={wasDelivered} />
        </div>
        {order.goodsReceivedNotes.map((note) => (
          <DeliveryNote key={note.id} note={note} />
        ))}
      </div>
    </>
  )
}

function OrderHistory({ order }: { order: PurchaseOrder }) {
  const user = useUser()
  const isWaitingForSomeoneElse = order.status === 'PENDING' && !can(user.role, 'purchase.decide')
  return (
    <>
      <p>
        Written by {order.createdBy} on {formatDateTime(order.createdAt)}.
        {order.decidedBy && order.status !== 'REJECTED' && ` Approved by ${order.decidedBy}.`}
      </p>
      {isWaitingForSomeoneElse && (
        <Notice tone="info">A manager has to approve this order before it goes out.</Notice>
      )}
      {order.status === 'REJECTED' && (
        <Notice tone="warning">
          <strong>Rejected by {order.decidedBy}.</strong> {order.rejectionReason}
        </Notice>
      )}
    </>
  )
}

/** Shows only the steps that fit both the status of the order and the role of the user. */
function OrderActions({ order }: { order: PurchaseOrder }) {
  const { role } = useUser()
  const showToast = useToast()
  const showError = useErrorToast()
  const submit = useSave(api.submitPurchase)
  const { print, printout } = usePrint(<OrderPaper order={order} />)
  const wasApproved = order.decidedBy !== null && order.status !== 'REJECTED'

  async function sendForApproval() {
    try {
      await submit.mutateAsync(order.id)
      showToast(`${order.id} sent for approval.`)
    } catch (error) {
      showError(error)
    }
  }

  return (
    <>
      {order.status === 'DRAFT' && can(role, 'purchase.create') && (
        <>
          <Link to={`/purchases/${order.id}/edit`} className={buttonClasses()}>
            Edit draft
          </Link>
          <Button look="primary" isBusy={submit.isPending} onClick={sendForApproval}>
            Send for approval
          </Button>
        </>
      )}
      {order.status === 'PENDING' && can(role, 'purchase.decide') && (
        <OrderDecision order={order} />
      )}
      {wasApproved && <Button onClick={print}>Print order</Button>}
      {canReceive(order.status) && can(role, 'purchase.receive') && (
        <Link to={`/purchases/${order.id}/receive`} className={buttonClasses('primary')}>
          Record delivery
        </Link>
      )}
      {printout}
    </>
  )
}

function DeliveryNote({ note }: { note: GoodsReceivedNote }) {
  return (
    <section className="rounded-md bg-sheet p-4">
      <h2 className="text-lg font-bold">Goods received note {note.id}</h2>
      <p className="mb-2 text-sm text-ink-soft">
        Received by {note.receivedBy} on {formatDateTime(note.createdAt)}
      </p>
      <ul>
        {note.items.map((item) => (
          <li key={item.productId}>
            {item.receivedQty} × {item.productName}
          </li>
        ))}
      </ul>
    </section>
  )
}
