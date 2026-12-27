import { useState } from 'react'
import { api, errorText } from '@/api/client'
import type { Role } from '@/api/types'
import { startSession } from '@/app/session'
import { ROLE_LABEL } from '@/domain/permissions'
import { Button } from '@/ui/Button'
import { Notice } from '@/ui/Notice'

/** Must match the accounts in src/mocks/seed.ts. Shown only while the app runs on demo data. */
const DEMO_LOGINS: Record<Role, string> = {
  MANAGER: 'manager',
  CASHIER: 'cashier',
  INVENTORY: 'inventory',
  PURCHASING: 'purchasing',
}
const DEMO_PASSWORD = 'demo1234'

export function DemoAccounts() {
  const [error, setError] = useState<string | null>(null)

  async function signIn(username: string) {
    try {
      startSession(await api.login(username, DEMO_PASSWORD))
    } catch (failure) {
      setError(errorText(failure))
    }
  }

  return (
    <section className="mt-8">
      <h2 className="font-semibold">Try it with demo data</h2>
      <p className="mb-3 text-sm text-ink-soft">
        No backend is connected. Everything resets when you close the tab.
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="grid grid-cols-2 gap-2">
        {Object.entries(DEMO_LOGINS).map(([role, username]) => (
          <Button key={role} onClick={() => signIn(username)}>
            {ROLE_LABEL[role as Role]}
          </Button>
        ))}
      </div>
    </section>
  )
}
