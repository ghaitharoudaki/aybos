// A manager approves or rejects an order (UC-10).

import { useState } from 'react'
import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import type { PurchaseOrder } from '@/api/types'
import { config } from '@/config'
import { formatMoney } from '@/domain/money'
import { Button } from '@/ui/Button'
import { ConfirmDialog, Dialog, DialogActions } from '@/ui/Dialog'
import { TextAreaField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'

export function OrderDecision({ order }: { order: PurchaseOrder }) {
  const [openDialog, setOpenDialog] = useState<'approve' | 'reject' | null>(null)
  const showToast = useToast()
  const approve = useSave(api.approvePurchase)

  return (
    <>
      <Button onClick={() => setOpenDialog('reject')}>Reject order</Button>
      <Button look="primary" onClick={() => setOpenDialog('approve')}>
        Approve order
      </Button>
      {openDialog === 'approve' && (
        <ConfirmDialog
          title={`Approve ${order.id}?`}
          consequence={`This commits ${formatMoney(order.totalCost)} ${config.currency} to ${order.supplierName}. An approved order cannot be changed.`}
          confirmLabel="Approve order"
          onConfirm={async () => {
            await approve.mutateAsync(order.id)
            showToast(`${order.id} approved. Print it and send it to ${order.supplierName}.`)
          }}
          onClose={() => setOpenDialog(null)}
        />
      )}
      {openDialog === 'reject' && (
        <RejectDialog order={order} onClose={() => setOpenDialog(null)} />
      )}
    </>
  )
}

function RejectDialog({ order, onClose }: { order: PurchaseOrder; onClose: () => void }) {
  const showToast = useToast()
  const reject = useSave((reason: string) => api.rejectPurchase(order.id, reason))
  const form = useForm({
    initial: { reason: '' },
    validate: ({ reason }) => ({
      reason: reason.trim() ? undefined : `Write the reason. ${order.createdBy} will read it.`,
    }),
    onSubmit: async ({ reason }) => {
      await reject.mutateAsync(reason.trim())
      showToast(`${order.id} rejected.`)
      onClose()
    },
  })

  return (
    <Dialog
      title={`Reject ${order.id}?`}
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <p>A rejected order is closed for good. To try again, a new order has to be written.</p>
        <TextAreaField
          label="Reason"
          placeholder="e.g. Too many for one week. Order half."
          {...form.field('reason')}
        />
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="danger" isBusy={form.isSubmitting}>
            Reject order
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
