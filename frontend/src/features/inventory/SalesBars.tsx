import type { DayOfSales } from './salesPace'

const shortDay = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const nameOf = (date: string) => shortDay.format(new Date(`${date}T12:00:00`))

/** Units sold on each of the last days. Today is darker, because it is still counting. */
export function SalesBars({ days }: { days: DayOfSales[] }) {
  const highest = Math.max(...days.map((day) => day.units), 1)
  const lastIndex = days.length - 1
  return (
    <ol className="flex items-end gap-1" aria-label="Units sold per day">
      {days.map((day, index) => {
        const isToday = index === lastIndex
        return (
          <li key={day.date} className="group flex-1" title={`${nameOf(day.date)}: ${day.units}`}>
            <span className="block h-5 text-center text-sm">
              <span className={isToday ? 'font-medium' : 'opacity-0 group-hover:opacity-100'}>
                {day.units}
              </span>
            </span>
            <span className="flex h-20 items-end border-b border-ink-soft">
              <span
                className={`block w-full rounded-t-sm ${isToday ? 'bg-chart-cash' : 'bg-chart-quiet'}`}
                style={{ height: `${(day.units / highest) * 100}%` }}
              />
            </span>
            <span className="block h-6 whitespace-nowrap pt-1 text-center text-xs text-ink-soft">
              {/* Only every third name fits. Screen readers still get all of them. */}
              <span className={index % 3 === lastIndex % 3 ? '' : 'sr-only'}>
                {isToday ? 'Today' : nameOf(day.date)}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}
