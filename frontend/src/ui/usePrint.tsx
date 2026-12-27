// Prints one document (a receipt, an order, a report) instead of the page around it. The document
// is placed next to the app only while printing, see the print rules in index.css.

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal, flushSync } from 'react-dom'

export function usePrint(paper: ReactNode) {
  const [isPrinting, setIsPrinting] = useState(false)

  useEffect(() => {
    const finish = () => setIsPrinting(false)
    window.addEventListener('afterprint', finish)
    return () => window.removeEventListener('afterprint', finish)
  }, [])

  function print() {
    // The browser prints what is on the page right now, so the document has to be there first.
    flushSync(() => setIsPrinting(true))
    window.print()
  }

  const printout =
    isPrinting && createPortal(<div className="printout">{paper}</div>, document.body)
  return { print, printout }
}
