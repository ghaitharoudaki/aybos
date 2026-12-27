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
