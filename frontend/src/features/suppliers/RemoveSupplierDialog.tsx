import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import type { Supplier } from '@/api/types'
import { ConfirmDialog } from '@/ui/Dialog'
import { useToast } from '@/ui/toasts'

interface RemoveSupplierDialogProps {
  supplier: Supplier
  orderCount: number
  onClose: () => void
}

/** A supplier with orders is kept, so the old orders still make sense. Others are deleted. */
export function RemoveSupplierDialog(props: RemoveSupplierDialogProps) {
  const { supplier, orderCount, onClose } = props
  const showToast = useToast()
  const removeSupplier = useSave(api.removeSupplier)

  async function remove() {
    // The server decides, because an order may have been added a moment ago.
    const { outcome } = await removeSupplier.mutateAsync(supplier.id)
    const result = outcome === 'DELETED' ? 'deleted' : 'is now inactive'
    showToast(`${supplier.name} ${result}.`)
  }

  if (orderCount > 0) {
    const orders = orderCount === 1 ? '1 purchase order' : `${orderCount} purchase orders`
    return (
      <ConfirmDialog
        title={`Make ${supplier.name} inactive?`}
        consequence={`${supplier.name} has ${orders}, so it cannot be deleted. An inactive supplier stays in the list but gets no new orders. You can activate it again at any time.`}
        confirmLabel="Make inactive"
        onConfirm={remove}
        onClose={onClose}
      />
    )
  }
  return (
    <ConfirmDialog
      title={`Delete ${supplier.name}?`}
      consequence="It has no purchase orders. Its contact details are deleted for good."
      confirmLabel="Delete supplier"
      isDangerous
      onConfirm={remove}
      onClose={onClose}
    />
  )
}
