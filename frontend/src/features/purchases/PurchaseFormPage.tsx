// Writing a purchase order (UC-10): new, from a low-stock alert, or continuing a draft.

import { useRef, useState, type FormEvent } from 'react'
import { useBlocker, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { api } from '@/api/client'
import { useProducts, usePurchase, useSave, useSuppliers } from '@/api/queries'
import type { Product, PurchaseInput, PurchaseOrder, Supplier } from '@/api/types'
import { config } from '@/config'
import { todayText } from '@/domain/dates'
import { formatMoney, parseAmount, parseUnits } from '@/domain/money'
import { Button } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'
import {
  emptyLine,
  hasProblems,
  lineForRestocking,
  lineFromItem,
  totalCost,
  type OrderLine,
} from './orderLines'
import { OrderLinesEditor } from './OrderLinesEditor'

/** Loads what the form needs, then shows it. */
export function PurchaseFormPage() {
  const { purchaseId } = useParams()
  return purchaseId ? <EditDraft purchaseId={purchaseId} /> : <OrderFormLoader />
}

function EditDraft({ purchaseId }: { purchaseId: string }) {
  const purchase = usePurchase(purchaseId)
  if (purchase.isPending) return <PageLoading />
  if (purchase.isError) {
    return <PageError error={purchase.error} onReload={() => purchase.refetch()} />
  }
  if (purchase.data.status !== 'DRAFT') {
    return (
      <>
        <PageHeader
          title={purchase.data.id}
          backTo={{ path: `/purchases/${purchaseId}`, label: 'Back to the order' }}
        />
        <Notice tone="info">This order was already sent, so it can no longer be edited.</Notice>
      </>
    )
  }
  return <OrderFormLoader draft={purchase.data} />
}

function OrderFormLoader({ draft }: { draft?: PurchaseOrder }) {
  const [searchParams] = useSearchParams()
  const suppliers = useSuppliers()
  const products = useProducts()

  if (suppliers.isPending || products.isPending) return <PageLoading />
  if (suppliers.isError || products.isError) {
    return (
      <PageError
        error={suppliers.error ?? products.error}
        onReload={() => {
          void suppliers.refetch()
          void products.refetch()
        }}
      />
    )
  }

  // A link such as /purchases/new?product=a&product=b starts the order with those products.
  const wantedIds = searchParams.getAll('product')
  const wantedProducts = products.data.filter((product) => wantedIds.includes(product.id))
  return (
    <OrderForm
      draft={draft}
      suppliers={suppliers.data}
      products={products.data}
      firstLines={findFirstLines(wantedProducts, draft)}
    />
  )
}

function findFirstLines(wantedProducts: Product[], draft?: PurchaseOrder): OrderLine[] {
  if (draft) return draft.items.map(lineFromItem)
  if (wantedProducts.length > 0) return wantedProducts.map(lineForRestocking)
  return [emptyLine()]
}

interface OrderFormProps {
  draft?: PurchaseOrder
  suppliers: Supplier[]
  products: Product[]
  firstLines: OrderLine[]
}

function OrderForm({ draft, suppliers, products, firstLines }: OrderFormProps) {
  const navigate = useNavigate()
  const showToast = useToast()
  const [savedLines] = useState(firstLines)
  const [lines, setLines] = useState(savedLines)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const wantsToSend = useRef(false)
  const isSaved = useRef(false)
  const save = useSave((input: PurchaseInput) =>
    draft ? api.updatePurchase(draft.id, input) : api.createPurchase(input),
  )

  const form = useForm({
    initial: {
      supplierId: draft?.supplierId ?? '',
      expectedDate: draft?.expectedDate ?? '',
      lines: '',
    },
    validate: ({ supplierId, expectedDate }) => ({
      supplierId: supplierId ? undefined : 'Choose a supplier.',
      expectedDate: findDateProblem(expectedDate),
      lines: hasProblems(lines) ? 'Check the products.' : undefined,
    }),
    onSubmit: async ({ supplierId, expectedDate }) => {
      const order = await save.mutateAsync({
        supplierId,
        expectedDate,
        items: lines.map((line) => ({
          productId: line.productId,
          qty: parseUnits(line.qty)!,
          unitCost: parseAmount(line.unitCost)!,
        })),
        submit: wantsToSend.current,
      })
      isSaved.current = true
      showToast(
        wantsToSend.current ? `${order.id} sent for approval.` : `${order.id} saved as draft.`,
      )
      navigate(`/purchases/${order.id}`)
    },
  })

  const hasChanges = form.isDirty || lines !== savedLines
  const leaving = useBlocker(({ currentLocation, nextLocation }) => {
    const isOtherPage = currentLocation.pathname !== nextLocation.pathname
    return hasChanges && !isSaved.current && isOtherPage
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    // Two buttons send this form. The one that was pressed says what should happen.
    const pressedButton = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    wantsToSend.current = pressedButton?.value === 'send'
    setWasSubmitted(true)
    void form.submit(event)
  }

  const activeSuppliers = suppliers.filter((supplier) => supplier.status === 'ACTIVE')

  return (
    <>
      <PageHeader
        title={draft ? `Edit ${draft.id}` : 'New purchase order'}
        backTo={{ path: '/purchases', label: 'Purchase orders' }}
      />
      <form noValidate onSubmit={submit} className="max-w-5xl space-y-6 panel p-5">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <SelectField label="Supplier" {...form.field('supplierId')}>
            <option value="">Choose a supplier</option>
            {activeSuppliers.map((supplier) => (
              <option key={supplier.id} value={supplier.id}>
                {supplier.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Expected delivery"
            type="date"
            min={todayText()}
            {...form.field('expectedDate')}
          />
        </div>
        <section>
          <h2 className="text-lg font-semibold">Products</h2>
          <OrderLinesEditor
            lines={lines}
            products={products}
            showsProblems={wasSubmitted}
            onChange={setLines}
          />
        </section>
        <div className="flex flex-wrap items-center justify-end gap-3 border-t-2 border-ink pt-4">
          <p className="me-auto text-lg">
            Total {config.currency}{' '}
            <strong className="text-2xl font-semibold">{formatMoney(totalCost(lines))}</strong>
          </p>
          <Button type="submit" value="draft" isBusy={form.isSubmitting}>
            Save draft
          </Button>
          <Button type="submit" value="send" look="primary" isBusy={form.isSubmitting}>
            Send for approval
          </Button>
        </div>
      </form>
      {leaving.state === 'blocked' && (
        <ConfirmDialog
          title="Leave without saving this order?"
          consequence="What you entered on this page will be lost."
          confirmLabel="Discard changes"
          cancelLabel="Keep editing"
          isDangerous
          onConfirm={() => leaving.proceed()}
          onClose={() => leaving.reset?.()}
        />
      )}
    </>
  )
}

function findDateProblem(expectedDate: string): string | undefined {
  if (!expectedDate) return 'Choose the day the goods should arrive.'
  if (expectedDate < todayText()) return 'This day has passed. Choose today or later.'
  return undefined
}
