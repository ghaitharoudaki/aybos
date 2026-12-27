import { api } from '@/api/client'
import { sessionExpired, startSession } from '@/app/session'
import { config } from '@/config'
import { Barcode } from '@/ui/Barcode'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useForm } from '@/ui/useForm'
import { DemoAccounts } from './DemoAccounts'

/** UC-01. The top of the form is a shelf price tag, the sign AYBOS is recognised by. */
export function LoginPage() {
  const form = useForm({
    initial: { username: '', password: '' },
    validate: ({ username, password }) => {
      const problems = {}
      if (!username.trim()) problems.username = 'Enter your username.'
      if (!password) problems.password = 'Enter your password.'
      return problems
    },
    onSubmit: async ({ username, password }) => startSession(await api.login(username, password)),
  })

  return (
    <main className="min-h-dvh">
      <div className="mx-auto w-full max-w-md px-4 pb-10 pt-[14vh]">
        <div className="rounded-t-lg bg-tag px-6 pb-4 pt-5">
          <div className="flex items-end justify-between gap-6">
            <h1 className="font-tag text-6xl font-extrabold leading-[0.8]">AYBOS</h1>
            <div className="relative w-32" aria-hidden>
              <Barcode code="6212026000016" className="h-11 w-full" />
              {form.isSubmitting && (
                <span className="scan-beam absolute inset-y-[-4px] w-0.5 bg-out" />
              )}
            </div>
          </div>
        </div>
        <form
          noValidate
          onSubmit={form.submit}
          className="space-y-4 rounded-b-lg border border-t-0 border-rail bg-sheet px-6 pb-6 pt-5"
        >
          <p>Sign in to {config.storeName}.</p>
          {sessionExpired() && !form.formError && (
            <Notice tone="info">Your session has ended. Sign in again to continue.</Notice>
          )}
          {form.formError && <Notice tone="error">{form.formError}</Notice>}
          <TextField
            label="Username"
            placeholder="Enter your username"
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            {...form.field('username')}
          />
          <TextField
            label="Password"
            placeholder="Enter your password"
            type="password"
            autoComplete="current-password"
            {...form.field('password')}
          />
          <Button type="submit" look="primary" isBusy={form.isSubmitting} className="w-full">
            Sign in
          </Button>
        </form>
        {/* DEV is true for "npm run dev" and false in a build for a store. */}
        {import.meta.env.DEV && <DemoAccounts />}
      </div>
    </main>
  )
}
