// Short confirmations at the bottom of the screen, such as "Price changed". They never take the
// focus, and they wait while the pointer or the keyboard is on them. Errors stay until dismissed.

import { createContext, use, useCallback, useEffect, useState, type ReactNode } from 'react'
import { errorText } from '@/api/client'
import { Button } from './Button'

const VISIBLE_FOR_MS = 10_000

interface Toast {
  id: number
  message: string
  isError?: boolean
  undo?: () => void
}

type ShowToast = (message: string, undo?: () => void) => void

type ShowError = (error: unknown) => void

const ToastContext = createContext<ShowToast>(() => {})
const ErrorToastContext = createContext<ShowError>(() => {})

export const useToast = () => use(ToastContext)

/** For actions without a form of their own, such as "Deactivate" in a list. */
export const useErrorToast = () => use(ErrorToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)

  // One message at a time: a new one replaces the old one, so nothing piles up.
  const showToast = useCallback<ShowToast>((message, undo) => {
    setToast({ id: Date.now(), message, undo })
  }, [])

  const showError = useCallback<ShowError>((error) => {
    setToast({ id: Date.now(), message: errorText(error), isError: true })
  }, [])

  return (
    <ToastContext value={showToast}>
      <ErrorToastContext value={showError}>{children}</ErrorToastContext>
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center p-4 print:hidden"
      >
        {toast && <ToastMessage key={toast.id} toast={toast} onClose={() => setToast(null)} />}
      </div>
    </ToastContext>
  )
}

function ToastMessage({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  const [isPaused, setIsPaused] = useState(false)

  useEffect(() => {
    if (isPaused || toast.isError) return
    const timer = setTimeout(onClose, VISIBLE_FOR_MS)
    return () => clearTimeout(timer)
  }, [isPaused, onClose, toast.isError])

  return (
    <div
      onPointerEnter={() => setIsPaused(true)}
      onPointerLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className={`pointer-events-auto flex items-center gap-4 rounded ${toast.isError ? 'bg-out' : 'bg-ink'} py-2 pe-2 ps-5 text-white shadow-lg max-sm:w-full`}
    >
      <span className="flex-1">{toast.message}</span>
      {toast.undo && (
        <Button
          look="secondary"
          onClick={() => {
            toast.undo!()
            onClose()
          }}
        >
          Undo
        </Button>
      )}
      <button type="button" onClick={onClose} className="min-h-10 px-3 font-semibold underline">
        Dismiss
      </button>
    </div>
  )
}
