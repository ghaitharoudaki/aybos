// Adding an employee, changing a role or setting a new password (UC-02).

import { api } from '@/api/client'
import { useSave } from '@/api/queries'
import { ROLE_LABEL } from '@/domain/permissions'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { SelectField, TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useToast } from '@/ui/toasts'
import { useForm } from '@/ui/useForm'

const USERNAME = /^[a-z0-9._-]{3,30}$/i

const ROLE_DUTIES = {
  MANAGER: 'Sees and does everything, including prices, approvals and users.',
  CASHIER: 'Uses the checkout and nothing else.',
  INVENTORY: 'Registers products, writes off stock and receives deliveries.',
  PURCHASING: 'Manages suppliers and writes purchase orders.',
}

/** Without an account it adds a new user. */
export function UserDialog({ account, onClose }) {
  const showToast = useToast()
  const save = useSave((values) => saveUser(values, account))

  const form = useForm({
    initial: {
      fullName: account?.fullName ?? '',
      username: account?.username ?? '',
      role: account?.role ?? '',
      password: '',
    },
    validate: (values) => {
      const problems = {}
      const passwordProblem = findPasswordProblem(values.password, Boolean(account))
      if (!values.fullName.trim()) problems.fullName = 'Enter the full name.'
      if (!USERNAME.test(values.username.trim())) {
        problems.username = 'Use 3 to 30 letters or digits, without spaces.'
      }
      if (!values.role) problems.role = 'Choose a role.'
      if (passwordProblem) problems.password = passwordProblem
      return problems
    },
    onSubmit: async (values) => {
      const saved = await save.mutateAsync(values)
      showToast(account ? `${saved.fullName} saved.` : `${saved.fullName} can now sign in.`)
      onClose()
    },
  })

  return (
    <Dialog
      title={account ? `Edit ${account.fullName}` : 'Add user'}
      isBusy={form.isSubmitting}
      isDirty={form.isDirty}
      onClose={onClose}
    >
      <form noValidate onSubmit={form.submit} className="space-y-4">
        {form.formError && <Notice tone="error">{form.formError}</Notice>}
        <TextField
          label="Full name"
          data-first-focus
          placeholder="e.g. Tala Rahme"
          {...form.field('fullName')}
        />
        <TextField
          label="Username"
          autoCapitalize="none"
          readOnly={Boolean(account)}
          hint={account && 'A username cannot be changed, because old records refer to it.'}
          placeholder="e.g. tala"
          {...form.field('username')}
        />
        <SelectField label="Role" hint={ROLE_DUTIES[form.values.role]} {...form.field('role')}>
          <option value="">Choose a role</option>
          {Object.entries(ROLE_LABEL).map(([role, label]) => (
            <option key={role} value={role}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextField
          label={account ? 'New password' : 'First password'}
          type="password"
          autoComplete="new-password"
          isOptional={Boolean(account)}
          hint={account && 'Fill this in only if the password was forgotten.'}
          placeholder="8 or more characters, with a letter and a number"
          {...form.field('password')}
        />
        <DialogActions>
          <Button type="submit" look="primary" isBusy={form.isSubmitting}>
            Save user
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function saveUser(values, account) {
  const fullName = values.fullName.trim()
  const role = values.role
  if (!account) {
    return api.createUser({
      fullName,
      role,
      username: values.username.trim(),
      password: values.password,
    })
  }
  const newPassword = values.password ? { password: values.password } : {}
  return api.updateUser(account.id, { fullName, role, ...newPassword })
}

function findPasswordProblem(password, isExistingUser) {
  if (isExistingUser && password === '') return null
  const hasLetter = /\p{Letter}/u.test(password)
  const hasNumber = /\p{Number}/u.test(password)
  if (password.length >= 8 && hasLetter && hasNumber) return null
  return 'Use at least 8 characters, with a letter and a number.'
}
