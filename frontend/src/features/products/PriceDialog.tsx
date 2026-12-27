// Changing a selling price (UC-04). The shelf tag shows the new price while it is typed.

import { useState } from 'react'
import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import type { Product } from '@/api/types'
import { formatMoney, minus, parseAmount } from '@/domain/money'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { PriceTag } from '@/ui/PriceTag'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'
import { BelowCostCheckbox } from './BelowCostCheckbox'
import { findBelowCostProblem, findPriceProblem, isBelowCost } from './priceRules'

export function PriceDialog({ product, onClose }: { product: Product; onClose: () => void }) {
  const showToast = useToast()
  const [isLossConfirmed, setIsLossConfirmed] = useState(false)
  const setPrice = useSave((price: number) => api.setPrice(product.id, price, isLossConfirmed))
  const cost = String(product.costPrice)

  const form = useForm({
    initial: { price: String(product.sellingPrice) },
    validate: ({ price }) => ({
      price:
        findPriceProblem(price) ??
        (isBelowCost(price, cost) ? findBelowCostProblem(cost, true, isLossConfirmed) : undefined),
    }),
    onSubmit: async ({ price }) => {
      const saved = await setPrice.mutateAsync(parseAmount(price)!)
      showToast(`${saved.name} now sells for ${formatMoney(saved.sellingPrice)}.`)
      onClose()
    },
  })

  const newPrice = parseAmount(form.values.price)
  const willLoseMoney = isBelowCost(form.values.price, cost)

  return (
    <Dialog
      title={`Change price of ${product.name}`}
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <PriceTag
          name={product.name}
          price={newPrice ?? product.sellingPrice}
          barcode={product.barcode}
          sku={product.sku}
        />
        <TextField
          label="New selling price"
          hint={priceHint(product, newPrice)}
          inputMode="decimal"
          data-first-focus
          placeholder={`e.g. ${product.sellingPrice}`}
          {...form.field('price')}
        />
        {willLoseMoney && (
          <BelowCostCheckbox isChecked={isLossConfirmed} onChange={setIsLossConfirmed} />
        )}
        <DialogActions>
          <Button type="submit" look="primary" isBusy={form.isSubmitting}>
            Change price
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function priceHint(product: Product, newPrice: number | null): string {
  const cost = `Cost is ${formatMoney(product.costPrice)}.`
  if (!newPrice) return cost

  const profitPerUnit = minus(newPrice, product.costPrice)
  const profitOrLoss = profitPerUnit < 0 ? 'loses' : 'earns'
  return `${cost} Each unit sold ${profitOrLoss} ${formatMoney(Math.abs(profitPerUnit))}.`
}
