// Dates are the store's own local dates, written as YYYY-MM-DD.

export function toDateText(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function todayText(): string {
  return toDateText(new Date())
}

export function daysFromToday(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}

const dayFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium' })
const timeFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'short' })

/** For a plain date such as 2026-03-14. Noon avoids slipping a day between time zones. */
export function formatDay(dateText: string): string {
  return dayFormat.format(new Date(`${dateText}T12:00:00`))
}

export function formatTime(timestamp: string): string {
  return timeFormat.format(new Date(timestamp))
}

export function formatDateTime(timestamp: string): string {
  const date = new Date(timestamp)
  return `${dayFormat.format(date)}, ${timeFormat.format(date)}`
}

/** How a delivery date relates to today, for example "due today" or "2 days late". */
export function dueText(expectedDate: string): string {
  const oneDay = 24 * 60 * 60 * 1000
  const difference = Date.parse(todayText()) - Date.parse(expectedDate)
  const daysLate = Math.round(difference / oneDay)
  if (daysLate === 0) return 'due today'
  if (daysLate < 0) return `expected ${formatDay(expectedDate)}`
  return daysLate === 1 ? '1 day late' : `${daysLate} days late`
}
