import { errorText } from '@/api/client'
import { Button } from './Button'
import { Notice } from './Notice'

/** Holds the place of a page while its data is on the way. */
export function PageLoading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-4">
      <div className="skeleton h-9 w-72 max-w-full" />
      <div className="skeleton h-48 w-full" />
    </div>
  )
}

export function PageError({ error, onReload }: { error: unknown; onReload: () => void }) {
  return (
    <Notice tone="error" action={<Button onClick={onReload}>Reload</Button>}>
      {errorText(error)}
    </Notice>
  )
}
