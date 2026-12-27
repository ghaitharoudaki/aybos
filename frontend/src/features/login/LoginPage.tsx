import { api } from '@/api/client'
import { sessionExpired, startSession } from '@/app/session'
import { config, IS_DEMO } from '@/config'
import { Barcode } from '@/ui/Barcode'
import { Button } from '@/ui/Button'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useForm } from '@/ui/useForm'
import { DemoAccounts } from './DemoAccounts'

/** UC-01. The form hangs from the shelf rail like a price tag. */
export function LoginPage() {
  const form = useForm({
    initial: { username: '', password: '' },
    validate: ({ username, password }) => ({
      username: username.trim() ? undefined : 'Enter your username.',
      password: password ? undefined : 'Enter your password.',
    }),
    onSubmit: async ({ username, password }) => startSession(await api.login(username, password)),
  })

  return (
    <main className="min-h-dvh">
      <div className="h-[22vh] min-h-24 bg-berry" />
      <div className="mx-auto -mt-12 w-full max-w-md px-4 pb-10">
        <div className="rounded-t-sm bg-tag px-6 pb-4 pt-5">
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
          className="space-y-4 rounded-b-sm bg-sheet px-6 pb-6 pt-5 shadow-[0_2px_0_theme(colors.rail)]"
        >
          <p>Sign in to {config.storeName}.</p>
          {sessionExpired() && !form.formError && (
            <Notice tone="info">Your session has ended. Sign in again to continue.</Notice>
          )}
          {form.formError && <Notice tone="error">{form.formError}</Notice>}
          <TextField
            label="Username"
            autoComplete="username"
            autoCapitalize="none"
            autoFocus
            {...form.field('username')}
          />
          <TextField
            label="Password"
            type="password"
            autoComplete="current-password"
            {...form.field('password')}
          />
          <Button type="submit" look="primary" isBusy={form.isSubmitting} className="w-full">
            Sign in
          </Button>
        </form>
        {IS_DEMO && <DemoAccounts />}
      </div>
    </main>
  )
}
