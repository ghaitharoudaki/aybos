import { Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { lineTotal } from '@/domain/cart'
import { formatMoney, parseUnits } from '@/domain/money'

/**
 * editingId is the line whose quantity is being typed, if any.
 * onQtyChanged gets the new quantity. 0 removes the line.
 */
export function CartTable({ cart, editingId, onSelect, onQtyChanged, onEditCancelled }) {
  return (
    <table className="w-full">
      <thead className="border-b border-rail text-sm text-ink-soft">
        <tr>
          <th className="px-4 py-2 text-start">Product</th>
          <th className="px-2 py-2 text-center">Qty</th>
          <th className="px-4 py-2 text-end">Total</th>
        </tr>
      </thead>
      <tbody>
        {cart.lines.map((line) => {
          const isSelected = line.productId === cart.selectedId
          return (
            <tr
              key={line.productId}
              // In a long sale the line that was just added must not stay hidden below the edge.
              ref={(row) => {
                if (isSelected) row?.scrollIntoView({ block: 'nearest' })
              }}
              aria-current={isSelected || undefined}
              onClick={() => onSelect(line.productId)}
              className={`border-b border-rail last:border-b-0 ${isSelected ? 'bg-berry-wash' : ''}`}
            >
              <td
                className={`border-s-4 px-3 py-2 ${isSelected ? 'border-berry' : 'border-transparent'}`}
              >
                <button type="button" className="text-start font-semibold">
                  {line.name}
                </button>
                <p className="text-sm text-ink-soft">{formatMoney(line.unitPrice)} each</p>
                <StockWarning line={line} />
              </td>
              <td className="px-2 text-center">
                {line.productId === editingId ? (
                  <QtyInput
                    line={line}
                    onEntered={(qty) => onQtyChanged(line.productId, qty)}
                    onCancelled={onEditCancelled}
                  />
                ) : (
                  <QtyButtons line={line} onChange={(qty) => onQtyChanged(line.productId, qty)} />
                )}
              </td>
              <td className="px-4 text-end font-semibold">{formatMoney(lineTotal(line))}</td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

function QtyButtons({ line, onChange }) {
  const buttonClasses =
    'inline-flex h-9 w-9 items-center justify-center rounded-md border border-rail bg-sheet hover:border-ink-soft'

  function changeTo(qty, event) {
    // The row would also take this click and select the line, which may just have been removed.
    event.stopPropagation()
    onChange(qty)
  }

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        aria-label={`One less ${line.name}`}
        className={buttonClasses}
        onClick={(event) => changeTo(line.qty - 1, event)}
      >
        <Minus aria-hidden size={16} />
      </button>
      <span className="min-w-8 font-semibold">{line.qty}</span>
      <button
        type="button"
        aria-label={`One more ${line.name}`}
        className={buttonClasses}
        onClick={(event) => changeTo(line.qty + 1, event)}
      >
        <Plus aria-hidden size={16} />
      </button>
    </div>
  )
}

/** The shelf may hold more than the records say, so this warns but does not block the cashier. */
function StockWarning({ line }) {
  if (line.qty <= line.available) return null
  return (
    <p className="text-sm font-semibold text-out">
      {line.available <= 0 ? 'Out of stock in the records.' : `Only ${line.available} in stock.`}{' '}
      <span className="font-normal text-ink">
        Lower the quantity or remove it to finish the sale.
      </span>
    </p>
  )
}

function QtyInput({ line, onEntered, onCancelled }) {
  const [text, setText] = useState('')
  const isUsable = text === '' || parseUnits(text) !== null

  function enter() {
    const qty = parseUnits(text)
    if (qty === null) onCancelled()
    else onEntered(qty)
  }

  return (
    <input
      ref={(input) => input?.focus()}
      aria-label={`Quantity of ${line.name}`}
      aria-invalid={!isUsable}
      inputMode="numeric"
      placeholder={String(line.qty)}
      value={text}
      onChange={(event) => setText(event.target.value)}
      onBlur={onCancelled}
      onKeyDown={(event) => {
        if (event.key === 'Enter') enter()
        if (event.key === 'Escape') onCancelled()
      }}
      className="w-20 rounded border-2 border-berry bg-sheet px-2 py-1 text-end aria-[invalid=true]:border-out"
    />
  )
}
