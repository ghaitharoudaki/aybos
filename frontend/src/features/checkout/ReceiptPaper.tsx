import type { Receipt } from '@/api/types'
import { config } from '@/config'
import { formatDateTime } from '@/domain/dates'
import { formatMoney } from '@/domain/money'

/** The receipt as it comes out of the 80 mm printer. */
export function ReceiptPaper({ receipt }: { receipt: Receipt }) {
  const isCash = receipt.tenderType === 'CASH'
  return (
    <div className="receipt-paper bg-white text-sm text-black">
      <p className="text-center text-base font-semibold">{config.storeName}</p>
      <p className="text-center">{formatDateTime(receipt.createdAt)}</p>
      <p className="mb-2 text-center">
        Receipt {receipt.receiptId}, {receipt.cashierName}
      </p>
      <table className="w-full border-y border-dashed border-black">
        <tbody>
          {receipt.items.map((item) => (
            <tr key={item.productId} className="align-top">
              <td className="py-0.5">
                {item.name}
                <span className="block">
                  {item.qty} × {formatMoney(item.unitPrice)}
                </span>
              </td>
              <td className="py-0.5 text-end">{formatMoney(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-2">
        <Row label="Subtotal" amount={receipt.subtotal} />
        <Row label="Tax" amount={receipt.tax} />
        <Row label={`Total ${config.currency}`} amount={receipt.total} isBold />
        <Row label={isCash ? 'Cash' : 'Card'} amount={receipt.tenderAmount} />
        {isCash && <Row label="Change" amount={receipt.changeDue} />}
      </dl>
      <p className="mt-3 text-center">Thank you for shopping with us.</p>
    </div>
  )
}

function Row({ label, amount, isBold }: { label: string; amount: number; isBold?: boolean }) {
  return (
    <div className={`flex justify-between ${isBold ? 'text-base font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd>{formatMoney(amount)}</dd>
    </div>
  )
}
