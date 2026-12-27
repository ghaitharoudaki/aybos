// Reads the pace of sales out of a product's ledger.

import type { PurchaseOrder, StockMovement } from '@/api/types'
import { daysFromToday, formatDay, toDateText, todayText } from '@/domain/dates'
import { daysLeft } from '@/domain/restock'

export interface DayOfSales {
  date: string
  units: number
}

/** The last few days, oldest first, ending with today. */
export function salesPerDay(movements: StockMovement[], numberOfDays: number): DayOfSales[] {
  const unitsByDate = new Map<string, number>()
  for (const movement of movements) {
    if (movement.type !== 'SALE') continue
    const date = toDateText(new Date(movement.createdAt))
    // A sale lowers the stock, so its change is negative.
    unitsByDate.set(date, (unitsByDate.get(date) ?? 0) - movement.quantityDelta)
  }

  const days: DayOfSales[] = []
  for (let daysAgo = numberOfDays - 1; daysAgo >= 0; daysAgo--) {
    const date = toDateText(daysFromToday(-daysAgo))
    days.push({ date, units: unitsByDate.get(date) ?? 0 })
  }
  return days
}

export function averagePerDay(movements: StockMovement[]): number {
  const days = salesPerDay(movements, 28)
  return Math.round((totalUnits(days) / days.length) * 10) / 10
}

/** Today is left out, because it is not over yet. */
export function trendText(movements: StockMovement[]): string {
  const fullDays = salesPerDay(movements, 15).slice(0, -1)
  const weekBefore = totalUnits(fullDays.slice(0, 7))
  const lastWeek = totalUnits(fullDays.slice(7))

  if (weekBefore === 0) return 'No sales in the week before to compare with.'
  const percent = Math.round(((lastWeek - weekBefore) / weekBefore) * 100)
  if (Math.abs(percent) < 5) return 'About the same as the week before.'
  return `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}% on the week before.`
}

/** Compares how long the stock lasts with the day the next delivery is expected. */
export function coverageText(
  stock: number,
  soldPerDay: number,
  nextOrder: Pick<PurchaseOrder, 'id' | 'expectedDate'> | undefined,
): string {
  if (!nextOrder) return 'Nothing is on its way.'

  const arrival = `${nextOrder.id} arrives on ${formatDay(nextOrder.expectedDate)}.`
  if (stock <= 0) return `The shelf is empty until ${arrival}`

  const days = daysLeft(stock, soldPerDay)
  const daysShort = days === null ? 0 : daysUntil(nextOrder.expectedDate) - days
  if (daysShort <= 0) return `Enough to last until ${arrival}`
  return `Runs out about ${daysShort} ${daysShort === 1 ? 'day' : 'days'} before ${nextOrder.id} arrives.`
}

function totalUnits(days: DayOfSales[]): number {
  return days.reduce((total, day) => total + day.units, 0)
}

function daysUntil(date: string): number {
  const oneDay = 24 * 60 * 60 * 1000
  return Math.round((Date.parse(date) - Date.parse(todayText())) / oneDay)
}
