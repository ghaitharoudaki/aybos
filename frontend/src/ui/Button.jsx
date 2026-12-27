const LOOKS = {
  primary: 'bg-berry text-white hover:bg-berry-deep',
  secondary: 'border border-rail bg-sheet text-ink hover:border-ink-soft',
  danger: 'bg-out text-white hover:brightness-90',
  quiet: 'text-berry underline decoration-berry/40 underline-offset-4 hover:decoration-berry',
}

export function buttonClasses(look = 'secondary') {
  const spacing = look === 'quiet' ? '' : 'px-4'
  return `inline-flex min-h-10 items-center justify-center whitespace-nowrap gap-2 rounded-md ${spacing} font-medium ${LOOKS[look]}`
}

/**
 * isBusy shows that work is going on, and further clicks do nothing until it is over.
 * shortcut is a key to print on the button, such as F12.
 */
export function Button({
  look,
  isBusy = false,
  shortcut,
  className = '',
  children,
  onClick,
  ...rest
}) {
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
