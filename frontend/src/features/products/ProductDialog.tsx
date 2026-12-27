// Registering a product and editing its details (UC-03).

import { useState } from 'react'
import { api } from '@/api/client'
import { useCategories, useSave } from '@/api/queries'
import type { Product, ProductDetailsInput } from '@/api/types'
import { useUser } from '@/app/session'
import { barcodeProblem } from '@/domain/barcode'
import { parseAmount, parseUnits } from '@/domain/money'
import { can } from '@/domain/permissions'
import { useBarcodeScanner } from '@/features/checkout/useBarcodeScanner'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'
import { BelowCostCheckbox } from './BelowCostCheckbox'
import { findBelowCostProblem, findPriceProblem, isBelowCost } from './priceRules'

interface ProductDialogProps {
  /** Leave it out to register a new product. */
  product?: Product
  onArchive?: () => void
  onClose: () => void
}

export function ProductDialog({ product, onArchive, onClose }: ProductDialogProps) {
  const user = useUser()
  const isManager = can(user.role, 'price.edit')
  const categories = useCategories()
  const showToast = useToast()
  const [isLossConfirmed, setIsLossConfirmed] = useState(false)
  const createProduct = useSave(api.createProduct)
  const updateProduct = useSave((input: Partial<ProductDetailsInput>) =>
    api.updateProduct(product!.id, input),
  )

  const form = useForm({
    initial: {
      name: product?.name ?? '',
      barcode: product?.barcode ?? '',
      sku: product?.sku ?? '',
      categoryId: product?.categoryId ?? '',
      costPrice: product ? String(product.costPrice) : '',
      sellingPrice: product ? String(product.sellingPrice) : '',
      taxRate: product ? String(product.taxRate) : '',
      reorderLevel: product ? String(product.reorderLevel) : '',
    },
    validate: (values) => ({
      name: values.name.trim() ? undefined : 'Enter the product name.',
      barcode: values.barcode
        ? (barcodeProblem(values.barcode.trim()) ?? undefined)
        : 'Scan the barcode, or type its 12 or 13 digits.',
      sku: values.sku.trim() ? undefined : 'Enter your own short code, for example DAI-001.',
      categoryId: values.categoryId ? undefined : 'Choose a category.',
      costPrice: findPriceProblem(values.costPrice),
      sellingPrice:
        findPriceProblem(values.sellingPrice) ??
        (isBelowCost(values.sellingPrice, values.costPrice)
          ? findBelowCostProblem(values.costPrice, isManager, isLossConfirmed)
          : undefined),
      taxRate: findTaxRateProblem(values.taxRate),
      reorderLevel:
        parseUnits(values.reorderLevel) === null
          ? 'Enter a whole number, for example 20.'
          : undefined,
    }),
    onSubmit: async (values) => {
      const details: ProductDetailsInput = {
        name: values.name.trim(),
        sku: values.sku.trim().toUpperCase(),
        barcode: values.barcode.trim(),
        categoryId: values.categoryId,
        costPrice: parseAmount(values.costPrice)!,
        taxRate: parseAmount(values.taxRate)!,
        reorderLevel: parseUnits(values.reorderLevel)!,
      }
      if (product) {
        const { taxRate, ...withoutTaxRate } = details
        // A clerk's form leaves the tax rate out, so it cannot undo a manager's change.
        await updateProduct.mutateAsync(isManager ? { ...withoutTaxRate, taxRate } : withoutTaxRate)
      } else {
        await createProduct.mutateAsync({
          ...details,
          sellingPrice: parseAmount(values.sellingPrice)!,
          managerOverride: isLossConfirmed,
        })
      }
      showToast(product ? `${details.name} saved.` : `${details.name} added to the catalogue.`)
      onClose()
    },
  })

  // A scan always belongs in the barcode field, even if the cursor was somewhere else.
  useBarcodeScanner((code) => {
    const otherField = findFieldEndingWith(form.values, code)
    form.setValues({
      ...form.values,
      ...(otherField && { [otherField]: form.values[otherField].slice(0, -code.length) }),
      barcode: code,
    })
  })

  // Like the price: anyone who registers a product enters it, only a manager changes it later.
  const canSetTaxRate = isManager || !product
  const willLoseMoney = isBelowCost(form.values.sellingPrice, form.values.costPrice)

  return (
    <Dialog
      title={product ? `Edit ${product.name}` : 'New product'}
      isWide
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <TextField
            label="Product name"
            data-first-focus
            placeholder="e.g. Whole milk 1 L"
            {...form.field('name')}
          />
          <SelectField label="Category" {...form.field('categoryId')}>
            <option value="">Choose a category</option>
            {categories.data?.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </SelectField>
          <TextField
            label="Barcode"
            hint="Scan it with the reader, or type the digits."
            inputMode="numeric"
            placeholder="e.g. 6211002004116"
            {...form.field('barcode')}
          />
          <TextField
            label="SKU"
            hint="Your own short code."
            placeholder="e.g. DAI-001"
            {...form.field('sku')}
          />
          <TextField
            label="Cost price"
            inputMode="decimal"
            placeholder="e.g. 98"
            {...form.field('costPrice')}
          />
          <TextField
            label="Selling price"
            inputMode="decimal"
            readOnly={Boolean(product)}
            hint={product && sellingPriceHint(isManager)}
            placeholder="e.g. 120"
            {...form.field('sellingPrice')}
          />
          <TextField
            label="Tax rate in %"
            hint={
              canSetTaxRate
                ? 'Added to the price at the till. Enter 0 for no tax.'
                : 'Only a manager can change the tax rate.'
            }
            inputMode="decimal"
            readOnly={!canSetTaxRate}
            placeholder="e.g. 5"
            {...form.field('taxRate')}
          />
          <TextField
            label="Reorder level"
            hint="You get an alert when stock falls to this number."
            inputMode="numeric"
            placeholder="e.g. 30"
            {...form.field('reorderLevel')}
          />
        </div>
        {willLoseMoney && isManager && (
          <BelowCostCheckbox isChecked={isLossConfirmed} onChange={setIsLossConfirmed} />
        )}
        <DialogActions>
          {onArchive && (
            <Button look="quiet" className="me-auto" onClick={onArchive}>
              Archive product
            </Button>
          )}
          <Button type="submit" look="primary" isBusy={form.isSubmitting}>
            Save product
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function findTaxRateProblem(text: string): string | undefined {
  const taxRate = parseAmount(text)
  const isUsable = taxRate !== null && taxRate <= 100
  return isUsable ? undefined : 'Enter the tax rate from 0 to 100, for example 5.'
}

function sellingPriceHint(isManager: boolean): string {
  return isManager
    ? 'Use "Change price" in the list, so the change is recorded.'
    : 'Only a manager can change the selling price.'
}

function findFieldEndingWith<Name extends string>(values: Record<Name, string>, code: string) {
  const names = Object.keys(values) as Name[]
  return names.find((name) => name !== 'barcode' && values[name].endsWith(code))
}
