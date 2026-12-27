import { useEffect, useEffectEvent } from 'react'
import type { Receipt } from '@/api/types'
import { config } from '@/config'
import { formatMoney } from '@/domain/money'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { usePrint } from '@/ui/usePrint'
import { ReceiptPaper } from './ReceiptPaper'

/** Shows the change in large figures. Enter, or simply the next scan, starts the next sale. */
export function SaleCompleteDialog(props: { receipt: Receipt; onClose: () => void }) {
  const { receipt, onClose } = props
  const paper = <ReceiptPaper receipt={receipt} />
  const { print, printout } = usePrint(paper)

  const printByItself = useEffectEvent(() => {
    if (config.autoPrint) print()
  })
  useEffect(() => {
    // Waits until this screen has finished drawing, because printing needs a second drawing step.
    const timer = setTimeout(printByItself)
    return () => clearTimeout(timer)
  }, [])

  return (
    <Dialog title="Sale complete" onClose={onClose}>
      {receipt.tenderType === 'CASH' ? (
        <p className="mb-5">
          <span className="block text-lg">Give change</span>
          <span data-testid="change-due" className="text-6xl font-semibold leading-none">
            {formatMoney(receipt.changeDue)}{' '}
            <span className="text-xl font-semibold">{config.currency}</span>
          </span>
        </p>
      ) : (
        <p className="mb-5 text-lg">Paid by card, no change to give.</p>
      )}
      <div
        role="region"
        aria-label="Receipt"
        // A long receipt has to be scrollable with the arrow keys as well.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="max-h-[45vh] overflow-y-auto border border-rail p-4"
      >
        {paper}
      </div>
      <DialogActions>
        <Button onClick={print}>Print receipt</Button>
        <Button look="primary" data-first-focus shortcut="Enter" onClick={onClose}>
          Next customer
        </Button>
      </DialogActions>
      {printout}
    </Dialog>
  )
}
