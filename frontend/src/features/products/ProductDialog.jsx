// Registering a product and editing its details (UC-03).

import { useState } from 'react'
import { api } from '@/api/client'
import { useCategories, useSave } from '@/api/queries'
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

const EMPTY_VALUES = {
  name: '',
  barcode: '',
  sku: '',
  categoryId: '',
  costPrice: '',
  sellingPrice: '',
  taxRate: '',
  reorderLevel: '',
}

/** Without a product it registers a new one. */
export function ProductDialog({ product, onArchive, onClose }) {
  const user = useUser()
  const isManager = can(user.role, 'price.edit')
  const categories = useCategories()
  const showToast = useToast()
  const [isLossConfirmed, setIsLossConfirmed] = useState(false)
  const createProduct = useSave(api.createProduct)
  const updateProduct = useSave((input) => api.updateProduct(product.id, input))

  // Like the price: anyone who registers a product enters it, only a manager changes it later.
  const canSetTaxRate = isManager || !product

  const form = useForm({
    initial: product ? valuesOf(product) : EMPTY_VALUES,
    validate: (values) => {
      const problems = {}
      const priceProblem = findPriceProblem(values.sellingPrice)
      if (!values.name.trim()) problems.name = 'Enter the product name.'
      if (!values.barcode) problems.barcode = 'Scan the barcode, or type its 12 or 13 digits.'
      else problems.barcode = barcodeProblem(values.barcode.trim())
      if (!values.sku.trim()) problems.sku = 'Enter your own short code, for example DAI-001.'
      if (!values.categoryId) problems.categoryId = 'Choose a category.'
      problems.costPrice = findPriceProblem(values.costPrice)
      if (priceProblem) problems.sellingPrice = priceProblem
      else if (isBelowCost(values.sellingPrice, values.costPrice)) {
        problems.sellingPrice = findBelowCostProblem(values.costPrice, isManager, isLossConfirmed)
      }
      problems.taxRate = findTaxRateProblem(values.taxRate)
      if (parseUnits(values.reorderLevel) === null) {
        problems.reorderLevel = 'Enter a whole number, for example 20.'
      }
      return problems
    },
    onSubmit: async (values) => {
      const details = {
        name: values.name.trim(),
        sku: values.sku.trim().toUpperCase(),
        barcode: values.barcode.trim(),
        categoryId: values.categoryId,
        costPrice: parseAmount(values.costPrice),
        reorderLevel: parseUnits(values.reorderLevel),
      }
      // When a clerk edits a product the tax rate stays out, so it cannot undo a manager's change.
      if (canSetTaxRate) details.taxRate = parseAmount(values.taxRate)

      if (product) {
        await updateProduct.mutateAsync(details)
        showToast(`${details.name} saved.`)
      } else {
        details.sellingPrice = parseAmount(values.sellingPrice)
        details.managerOverride = isLossConfirmed
        await createProduct.mutateAsync(details)
        showToast(`${details.name} added to the catalogue.`)
      }
      onClose()
    },
  })

  // A scan always belongs in the barcode field, even if the cursor was somewhere else.
  useBarcodeScanner((code) => {
    const values = { ...form.values, barcode: code }
    const otherField = findFieldEndingWith(form.values, code)
    // The scanner has also typed the code there, so take it out again.
    if (otherField) values[otherField] = values[otherField].slice(0, -code.length)
    form.setValues(values)
  })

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

/** What a form shows is text, so the numbers of the product become text here. */
function valuesOf(product) {
  return {
    name: product.name,
    barcode: product.barcode,
    sku: product.sku,
    categoryId: product.categoryId,
    costPrice: String(product.costPrice),
    sellingPrice: String(product.sellingPrice),
    taxRate: String(product.taxRate),
    reorderLevel: String(product.reorderLevel),
  }
}

function findTaxRateProblem(text) {
  const taxRate = parseAmount(text)
  if (taxRate === null || taxRate > 100) return 'Enter the tax rate from 0 to 100, for example 5.'
  return null
}

function sellingPriceHint(isManager) {
  return isManager
    ? 'Use "Change price" in the list, so the change is recorded.'
    : 'Only a manager can change the selling price.'
}

function findFieldEndingWith(values, code) {
  const names = Object.keys(values)
  return names.find((name) => name !== 'barcode' && values[name].endsWith(code))
}
