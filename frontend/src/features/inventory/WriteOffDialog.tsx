// Recording damaged, expired or missing goods (UC-08).

import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import type { Product, WriteOffType } from '@/api/types'
import { parseUnits } from '@/domain/money'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, TextAreaField, TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'
import { MOVEMENT_NAMES, WRITE_OFF_REASONS } from './movementNames'

export function WriteOffDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const showToast = useToast()
  const adjustStock = useSave(api.adjustStock)
  const onHand = product.currentStock

  const form = useForm({
    initial: { type: '', units: '', note: '' },
    validate: (values) => ({
      type: values.type ? undefined : 'Choose what happened.',
      units: findUnitsProblem(values.units, onHand),
      note: values.note.trim() ? undefined : 'Write a short note, so others can follow it later.',
    }),
    onSubmit: async (values) => {
      const { newBalance } = await adjustStock.mutateAsync({
        productId: product.id,
        type: values.type as WriteOffType,
        quantityDelta: -parseUnits(values.units)!,
        note: values.note.trim(),
      })
      showToast(`Write-off recorded. ${product.name} now has ${newBalance} in stock.`)
      onClose()
    },
  })

  const units = parseUnits(form.values.units)
  const isPossible = units !== null && units > 0 && units <= onHand

  return (
    <Dialog
      title={`Write off ${product.name}`}
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <SelectField label="What happened" {...form.field('type')}>
          <option value="">Choose a reason</option>
          {WRITE_OFF_REASONS.map((reason) => (
            <option key={reason} value={reason}>
              {MOVEMENT_NAMES[reason]}
            </option>
          ))}
        </SelectField>
        <TextField
          label="Units to write off"
          hint={`${onHand} in stock.`}
          inputMode="numeric"
          placeholder="e.g. 3"
          {...form.field('units')}
        />
        <TextAreaField
          label="Note"
          placeholder="e.g. Two bottles broke while filling the shelf"
          {...form.field('note')}
        />
        {isPossible && (
          <Notice tone="info">
            <p className="font-semibold">
              Stock goes from {onHand} to {onHand - units}.
            </p>
            <p>The entry stays in the ledger and cannot be deleted.</p>
          </Notice>
        )}
        <DialogActions>
          <Button type="submit" look="primary" isBusy={form.isSubmitting}>
            Write off stock
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function findUnitsProblem(text: string, onHand: number): string | undefined {
  const units = parseUnits(text)
  if (!units) return 'Enter how many units, for example 3.'
  if (units > onHand) return `Cannot write off ${units} units. Total on hand is only ${onHand}.`
  return undefined
}
