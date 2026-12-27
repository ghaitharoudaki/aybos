import { useState } from 'react'
import { useCart } from '@/features/checkout/CartContext'
import { Button } from '@/ui/Button'
import { ConfirmDialog } from '@/ui/Dialog'
import { clearSession } from './session'

/** Signs out at once, unless that would throw away a sale in progress. */
export function SignOutButton() {
  const { cart } = useCart()
  const [isAsking, setIsAsking] = useState(false)

  function signOut() {
    window.history.replaceState(null, '', '/')
    clearSession()
  }

  return (
    <>
      <Button onClick={() => (cart.lines.length > 0 ? setIsAsking(true) : signOut())}>
        Sign out
      </Button>
      {isAsking && (
        <ConfirmDialog
          title="Sign out and drop the open sale?"
          consequence={`The checkout still holds ${cart.lines.length} scanned products. Signing out clears them.`}
          confirmLabel="Sign out"
          cancelLabel="Keep the sale"
          isDangerous
          onConfirm={signOut}
          onClose={() => setIsAsking(false)}
        />
      )}
    </>
  )
}
