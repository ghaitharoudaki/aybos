// BarcodeScannerHook (FR-05): notices scans anywhere on the page, wherever the focus is.

import { useEffect, useEffectEvent, useRef } from 'react'
import { ScanBuffer } from '@/domain/scanBuffer'

export function useBarcodeScanner(onScan: (code: string) => void) {
  const buffer = useRef(new ScanBuffer())
  const reportScan = useEffectEvent(onScan)

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      const code = buffer.current.press(event.key, event.timeStamp)
      if (code) {
        // The scanner's Enter must not also press a button or submit a form.
        event.preventDefault()
        event.stopPropagation()
        reportScan(code)
      }
    }
    // "capture" sees the key before any button or field on the page does.
    window.addEventListener('keydown', handleKey, { capture: true })
    return () => window.removeEventListener('keydown', handleKey, { capture: true })
  }, [])
}
