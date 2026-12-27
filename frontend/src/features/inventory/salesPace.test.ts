import type { StockMovement } from '@/api/types'
import { daysFromToday, toDateText } from '@/domain/dates'
import { coverageText, salesPerDay, trendText } from './salesPace'

function sale(daysAgo: number, units: number): StockMovement {
  return {
    id: `${daysAgo}`,
    productId: 'p1',
    type: 'SALE',
    quantityDelta: -units,
    balanceAfter: 0,
    referenceId: null,
    note: null,
    userName: 'Omar',
    createdAt: daysFromToday(-daysAgo).toISOString(),
  }
}
const inDays = (days: number) => ({ id: 'PO-1', expectedDate: toDateText(daysFromToday(days)) })

test('counts sales per day, with zero for days without any', () => {
  const days = salesPerDay([sale(0, 2), sale(0, 1), sale(2, 5)], 3)
  expect(days.map((day) => day.units)).toEqual([5, 0, 3])
})

test('write-offs and deliveries are not sales', () => {
  const writeOff: StockMovement = { ...sale(1, 4), type: 'DAMAGE' }
  expect(salesPerDay([writeOff], 2).map((day) => day.units)).toEqual([0, 0])
})

test('compares the last seven full days with the seven before', () => {
  expect(trendText([sale(1, 12), sale(8, 10)])).toBe('Up 20% on the week before.')
  expect(trendText([sale(1, 5), sale(8, 10)])).toBe('Down 50% on the week before.')
  expect(trendText([sale(1, 10), sale(8, 10)])).toBe('About the same as the week before.')
  expect(trendText([sale(1, 10)])).toBe('No sales in the week before to compare with.')
})

test('says whether the stock lasts until the next delivery', () => {
  expect(coverageText(10, 2, inDays(3))).toMatch(/^Enough to last until PO-1 arrives/)
  expect(coverageText(10, 2, inDays(8))).toBe('Runs out about 3 days before PO-1 arrives.')
  expect(coverageText(0, 2, inDays(8))).toMatch(/^The shelf is empty until PO-1 arrives/)
  expect(coverageText(10, 2, undefined)).toBe('Nothing is on its way.')
})
