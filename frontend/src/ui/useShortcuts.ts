import { useEffect, useEffectEvent } from 'react'

/** Runs an action when its key is pressed, for example { F12: openPayment }. */
export function useShortcuts(shortcuts: Record<string, () => void>) {
  const runShortcut = useEffectEvent((event: KeyboardEvent) => {
    const action = shortcuts[event.key]
    if (!action || event.repeat) return
    // Browsers use some of these keys themselves: F12 opens the developer tools.
    event.preventDefault()
    action()
  })

  useEffect(() => {
    window.addEventListener('keydown', runShortcut)
    return () => window.removeEventListener('keydown', runShortcut)
  }, [])
}
