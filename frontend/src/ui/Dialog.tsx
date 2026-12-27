// Dialogs interrupt, so they are used only for short forms and real decisions. The browser's own
// <dialog> keeps the focus inside, and gives it back to the button that opened it.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { errorText } from '@/api/client'
import { Button } from './Button'
import { Notice } from './Notice'

interface DialogProps {
  title: string
  children: ReactNode
  onClose: () => void
  /** Closing is blocked while something is being saved. */
  isBusy?: boolean
  /** When there is unsaved input, closing asks first. */
  isDirty?: boolean
  isWide?: boolean
  role?: 'dialog' | 'alertdialog'
}

export function Dialog(props: DialogProps) {
  const { title, children, onClose, isBusy, isDirty, isWide, role } = props
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  // Remembered before the dialog opens, so the focus can go back there afterwards.
  const [openedFrom] = useState(() => document.activeElement)
  const [isAskingToDiscard, setIsAskingToDiscard] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    // Opening moves the focus to the first button. Mark a better place with data-first-focus.
    dialog.querySelector<HTMLElement>('[data-first-focus]')?.focus()
    return () => {
      dialog.close()
      if (openedFrom instanceof HTMLElement) openedFrom.focus()
    }
  }, [openedFrom])

  function requestClose() {
    if (isBusy) return
    if (isDirty) setIsAskingToDiscard(true)
    else onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      role={role}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
      // A dialog inside this one sends its own cancel event up. Only handle ours.
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          requestClose()
        }
      }}
      className={`m-auto w-full ${isWide ? 'max-w-3xl' : 'max-w-lg'} rounded-xl border border-rail bg-sheet p-0 text-ink shadow-2xl backdrop:bg-ink/40 max-sm:m-0 max-sm:h-dvh max-sm:max-h-none max-sm:max-w-none max-sm:rounded-none`}
    >
      <header className="flex items-start justify-between gap-4 border-b border-rail px-5 py-3">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <Button look="quiet" onClick={requestClose}>
          Close
        </Button>
      </header>
      <div className="px-5 py-4">
        {isAskingToDiscard && (
          <div className="mb-4">
            <Notice
              tone="warning"
              action={
                <>
                  <Button autoFocus onClick={() => setIsAskingToDiscard(false)}>
                    Keep editing
                  </Button>
                  <Button look="danger" onClick={onClose}>
                    Discard changes
                  </Button>
                </>
              }
            >
              Your changes are not saved.
            </Notice>
          </div>
        )}
        {children}
      </div>
    </dialog>
  )
}

/** The buttons at the bottom of a dialog: the safe one first, then the main action. */
export function DialogActions({ children }: { children: ReactNode }) {
  return (
    <div className="mt-6 flex flex-wrap justify-end gap-3 max-sm:flex-col max-sm:*:w-full">
      {children}
    </div>
  )
}

interface ConfirmDialogProps {
  /** A question that names the object, such as "Delete supplier Barada Foods?" */
  title: string
  /** What will happen, in one or two sentences. */
  consequence: ReactNode
  confirmLabel: string
  cancelLabel?: string
  isDangerous?: boolean
  onConfirm: () => Promise<unknown> | void
  onClose: () => void
}

export function ConfirmDialog(props: ConfirmDialogProps) {
  const { title, consequence, confirmLabel, cancelLabel = 'Cancel', isDangerous } = props
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function confirm() {
    setIsBusy(true)
    setError(null)
    try {
      await props.onConfirm()
      props.onClose()
    } catch (failure) {
      setError(errorText(failure))
      setIsBusy(false)
    }
  }

  return (
    <Dialog title={title} role="alertdialog" isBusy={isBusy} onClose={props.onClose}>
      <div className="space-y-4">
        <div>{consequence}</div>
        {error && <Notice tone="error">{error}</Notice>}
      </div>
      <DialogActions>
        <Button data-first-focus onClick={props.onClose}>
          {cancelLabel}
        </Button>
        <Button look={isDangerous ? 'danger' : 'primary'} isBusy={isBusy} onClick={confirm}>
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
