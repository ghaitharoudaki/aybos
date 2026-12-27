import type { ButtonHTMLAttributes, Ref } from 'react'

type Look = 'primary' | 'secondary' | 'danger' | 'quiet'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  look?: Look
  /** While true the button shows that work is going on, and further clicks do nothing. */
  isBusy?: boolean
  /** A keyboard shortcut to print on the button, such as F12. */
  shortcut?: string
  /** Gets the focus when a dialog opens. */
  'data-first-focus'?: boolean
  ref?: Ref<HTMLButtonElement>
}

const LOOKS: Record<Look, string> = {
  primary: 'bg-berry text-white hover:bg-berry-deep',
  secondary: 'border border-rail bg-sheet text-ink hover:border-ink-soft',
  danger: 'bg-out text-white hover:brightness-90',
  quiet: 'text-berry underline decoration-berry/40 underline-offset-4 hover:decoration-berry',
}

export function buttonClasses(look: Look = 'secondary') {
  const spacing = look === 'quiet' ? '' : 'px-4'
  return `inline-flex min-h-10 items-center justify-center whitespace-nowrap gap-2 rounded-md ${spacing} font-medium ${LOOKS[look]}`
}

export function Button(props: ButtonProps) {
  const { look, isBusy = false, shortcut, className = '', children, onClick, ...rest } = props
  return (
    <button
      type="button"
      {...rest}
      className={`${buttonClasses(look)} ${className}`}
      aria-busy={isBusy}
      aria-disabled={isBusy || undefined}
      aria-keyshortcuts={shortcut}
      onClick={(event) => {
        if (isBusy) event.preventDefault()
        else onClick?.(event)
      }}
    >
      {isBusy && <span aria-hidden className="busy-dot" />}
      {children}
      {shortcut && (
        <kbd
          aria-hidden
          className="rounded-sm border border-current px-1 font-sans text-sm font-medium opacity-80"
        >
          {shortcut}
        </kbd>
      )}
    </button>
  )
}
