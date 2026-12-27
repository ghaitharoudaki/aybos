// Signs in with one click while the app is shown or developed. A build for a real store leaves this
// out, because anyone could walk in without knowing a password.

import { useState } from 'react'
import { api, errorText } from '@/api/client'
import type { Role } from '@/api/types'
import { startSession } from '@/app/session'
import { ROLE_LABEL } from '@/domain/permissions'
import { Button } from '@/ui/Button'
import { Notice } from '@/ui/Notice'

/** The accounts that `npm run db:setup` creates, see backend/database/seed.sql. */
const DEMO_USERNAMES: Record<Role, string> = {
  MANAGER: 'manager',
  CASHIER: 'cashier',
  INVENTORY: 'inventory',
  PURCHASING: 'purchasing',
}
const DEMO_PASSWORD = 'demo1234'

export function DemoAccounts() {
  const [chosenRole, setChosenRole] = useState<Role | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function signInAs(role: Role) {
    if (chosenRole) return
    setChosenRole(role)
    setError(null)
    try {
      startSession(await api.login(DEMO_USERNAMES[role], DEMO_PASSWORD))
    } catch (failure) {
      setError(errorText(failure))
      setChosenRole(null)
    }
  }

  return (
    <section aria-labelledby="demo-accounts" className="mt-6">
      <h2 id="demo-accounts" className="mb-2 font-medium">
        Demo: sign in with one click
      </h2>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(DEMO_USERNAMES) as Role[]).map((role) => (
          <Button key={role} isBusy={role === chosenRole} onClick={() => signInAs(role)}>
            {ROLE_LABEL[role]}
          </Button>
        ))}
      </div>
      {error && (
        <div className="mt-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}
    </section>
  )
}
