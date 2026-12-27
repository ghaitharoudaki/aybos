import type { DailyReport } from '@/api/types'
import { formatMoney } from '@/domain/money'

/** One bar that shows how the day's revenue divides into cash and card. */
export function TenderSplit({ report }: { report: DailyReport }) {
  const parts = [
    { label: 'Cash', amount: report.cashTotal, colour: 'bg-chart-cash' },
    { label: 'Card', amount: report.cardTotal, colour: 'bg-chart-card' },
  ]
  return (
    <div>
      <div aria-hidden className="flex h-5 gap-0.5">
        {parts
          .filter((part) => part.amount > 0)
          .map((part) => (
            <span
              key={part.label}
              className={`${part.colour} first:rounded-s last:rounded-e`}
              style={{ flexGrow: part.amount, flexBasis: 0 }}
            />
          ))}
      </div>
      <dl className="mt-3 flex flex-wrap gap-x-10 gap-y-2">
        {parts.map((part) => (
          <div key={part.label}>
            <dt className="flex items-center gap-2">
              <span aria-hidden className={`h-3 w-3 rounded-sm ${part.colour}`} />
              {part.label}
            </dt>
            <dd>
              <strong className="text-lg">{formatMoney(part.amount)}</strong>{' '}
              <span className="text-ink-soft">{percentOf(part.amount, report.revenue)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function percentOf(amount: number, total: number): string {
  return `${Math.round((amount / total) * 100)}%`
}
