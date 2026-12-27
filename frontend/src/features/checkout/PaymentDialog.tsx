// Taking the money (UC-06). Built so that the hands never leave the keyboard:
// F12 opens it, type the cash, Enter finishes. F9 switches between cash and card.

import { useMutation } from '@tanstack/react-query'
import { useRef, useState, type FormEvent } from 'react'
import { ApiError, api, errorText } from '@/api/client'
import type { Receipt, TenderType } from '@/api/types'
import { config } from '@/config'
import { cartTotals, changeDue, type Cart } from '@/domain/cart'
import { formatMoney, minus, parseAmount } from '@/domain/money'
import { Button } from '@/ui/Button'
import { Dialog, DialogActions } from '@/ui/Dialog'
import { TextField } from '@/ui/fields'
import { Notice } from '@/ui/Notice'
import { useShortcuts } from '@/ui/useShortcuts'
import { createSaleKey } from './saleKey'
import { useBarcodeScanner } from './useBarcodeScanner'

interface PaymentDialogProps {
  cart: Cart
  onPaid: (receipt: Receipt) => void
  onOutOfStock: (error: ApiError) => void
  onClose: () => void
}

export function PaymentDialog({ cart, onPaid, onOutOfStock, onClose }: PaymentDialogProps) {
  const { total } = cartTotals(cart, config.taxRate)
  const [tenderType, setTenderType] = useState<TenderType>('CASH')
  const [cashText, setCashText] = useState('')
  const [cashError, setCashError] = useState<string>()
  const [scanWasIgnored, setScanWasIgnored] = useState(false)
  const cashInput = useRef<HTMLInputElement>(null)
  // One key for as long as this dialog is open, so trying again repeats the same sale.
  const [saleKey] = useState(createSaleKey)

  const payment = useMutation({
    mutationFn: (tenderAmount: number) =>
      api.checkout(
        {
          items: cart.lines.map(({ productId, qty }) => ({ productId, qty })),
          tenderType,
          tenderAmount,
        },
        saleKey,
      ),
    onSuccess: onPaid,
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK') onOutOfStock(error)
    },
  })

  const cashReceived = parseAmount(cashText)
  const change = cashReceived === null ? null : changeDue(total, cashReceived)

  function completeSale() {
    if (payment.isPending) return
    if (tenderType === 'CARD') {
      payment.mutate(total)
      return
    }
    const problem = findCashProblem(cashReceived, total)
    setCashError(problem)
    if (problem) cashInput.current?.focus()
    else payment.mutate(cashReceived!)
  }

  function choose(nextType: TenderType) {
    setTenderType(nextType)
    setCashError(undefined)
  }

  useShortcuts({
    F12: completeSale,
    F9: () => choose(tenderType === 'CASH' ? 'CARD' : 'CASH'),
  })

  // Without this, a scanned code would be typed into the cash field and taken as the amount.
  useBarcodeScanner(() => {
    setCashText('')
    setScanWasIgnored(true)
  })

  return (
    <Dialog title="Payment" isBusy={payment.isPending} onClose={onClose}>
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          completeSale()
        }}
        className="space-y-5"
      >
        <p className="flex items-baseline justify-between">
          <span className="text-lg">Total to pay</span>
          <span className="text-4xl font-semibold">
            {formatMoney(total)} <span className="text-lg font-semibold">{config.currency}</span>
          </span>
        </p>

        <TenderChoice value={tenderType} onChoose={choose} />

        {tenderType === 'CASH' ? (
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <TextField
                ref={cashInput}
                label="Cash received"
                inputMode="decimal"
                data-first-focus
                className="text-xl font-semibold"
                value={cashText}
                error={cashError}
                onChange={(event) => {
                  setCashText(event.target.value)
                  setCashError(undefined)
                  setScanWasIgnored(false)
                }}
              />
            </div>
            <Button
              className="mt-7"
              onClick={() => {
                setCashText(String(total))
                cashInput.current?.focus()
              }}
            >
              Exact amount
            </Button>
          </div>
        ) : (
          <p>Take the payment on the card terminal, then complete the sale here.</p>
        )}

        {tenderType === 'CASH' && change !== null && (
          <p className="flex items-baseline justify-between text-lg">
            <span>Change</span>
            <strong className="text-xl">{formatMoney(change)}</strong>
          </p>
        )}

        {scanWasIgnored && (
          <Notice tone="warning">
            Scan ignored. Finish this payment first, or close it to add the product.
          </Notice>
        )}
        {payment.isError && <Notice tone="error">{errorText(payment.error)}</Notice>}

        <DialogActions>
          <Button onClick={onClose}>Back to sale</Button>
          <Button type="submit" look="primary" shortcut="F12" isBusy={payment.isPending}>
            Complete sale
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  )
}

function findCashProblem(cashReceived: number | null, total: number): string | undefined {
  if (cashReceived === null) return 'Enter the cash received, for example 500.'
  if (cashReceived < total) return `${formatMoney(minus(total, cashReceived))} is still missing.`
  return undefined
}

function TenderChoice(props: { value: TenderType; onChoose: (type: TenderType) => void }) {
  const choices: [TenderType, string][] = [
    ['CASH', 'Cash'],
    ['CARD', 'Card'],
  ]
  return (
    <fieldset>
      <legend className="mb-1 font-semibold">
        Payment method <span className="font-normal text-ink-soft">(F9 switches)</span>
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {choices.map(([type, label]) => (
          <label
            key={type}
            className="flex min-h-12 cursor-pointer items-center gap-3 rounded border border-ink-soft px-4 font-semibold has-[:checked]:border-2 has-[:checked]:border-berry has-[:checked]:bg-berry-wash"
          >
            <input
              type="radio"
              name="tenderType"
              className="h-5 w-5 accent-berry"
              checked={props.value === type}
              onChange={() => props.onChoose(type)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
