// Registering and editing a supplier (UC-09).

import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'
import { PAYMENT_TERMS } from './paymentTerms'

const PHONE = /^\+?[\d\s()-]{7,20}$/
const EMAIL = /^\S+@\S+\.\S+$/

/** Without a supplier it registers a new one. */
export function SupplierDialog({ supplier, onClose }) {
  const showToast = useToast()
  const save = useSave((input) =>
    supplier ? api.updateSupplier(supplier.id, input) : api.createSupplier(input),
  )

  const form = useForm({
    initial: {
      name: supplier?.name ?? '',
      contactPerson: supplier?.contactPerson ?? '',
      phone: supplier?.phone ?? '',
      email: supplier?.email ?? '',
      address: supplier?.address ?? '',
      paymentTerms: supplier?.paymentTerms ?? 'COD',
    },
    validate: (values) => {
      const problems = {}
      if (!values.name.trim()) problems.name = 'Enter the company name.'
      if (!values.contactPerson.trim()) problems.contactPerson = 'Enter who to ask for.'
      if (!PHONE.test(values.phone.trim())) {
        problems.phone = 'Enter a phone number, for example +963 11 555 0100.'
      }
      if (!EMAIL.test(values.email.trim())) {
        problems.email = 'Enter an email address, for example orders@company.com.'
      }
      return problems
    },
    onSubmit: async (values) => {
      const saved = await save.mutateAsync({
        name: values.name.trim(),
        contactPerson: values.contactPerson.trim(),
        phone: values.phone.trim(),
        email: values.email.trim(),
        address: values.address.trim(),
        paymentTerms: values.paymentTerms,
      })
      showToast(`${saved.name} saved.`)
      onClose()
    },
  })

  return (
    <Dialog
      title={supplier ? `Edit ${supplier.name}` : 'Register supplier'}
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <TextField
          label="Company name"
          data-first-focus
          placeholder="e.g. Ghouta Dairy Farms"
          {...form.field('name')}
        />
        <TextField
          label="Contact person"
          placeholder="e.g. Hala Mansour"
          {...form.field('contactPerson')}
        />
        <TextField
          label="Phone"
          type="tel"
          placeholder="e.g. +963 11 555 0100"
          {...form.field('phone')}
        />
        <TextField
          label="Email"
          type="email"
          placeholder="e.g. orders@company.com"
          {...form.field('email')}
        />
        <TextField
          label="Address"
          isOptional
          placeholder="e.g. Industrial Road 12, Damascus"
          {...form.field('address')}
        />
        <SelectField label="Payment terms" {...form.field('paymentTerms')}>
          {Object.entries(PAYMENT_TERMS).map(([code, text]) => (
            <option key={code} value={code}>
              {text}
            </option>
          ))}
        </SelectField>
        <DialogActions>
          <Button type="submit" look="primary" isBusy={form.isSubmitting}>
            Save supplier
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}
