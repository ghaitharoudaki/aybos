// Module 7: low-stock alerts and the daily report (UC-12, UC-13).

import type { DailyReport, Receipt, StockAlert } from '@/api/types'
import { daysFromToday, toDateText } from '@/domain/dates'
import { sum } from '@/domain/money'
import { stockLevel } from '@/domain/stock'
import { db } from '../db'
import { route } from '../route'

/** Four whole weeks, so that busy and quiet weekdays count equally. */
const AVERAGE_OVER_DAYS = 28

const URGENCY = { OUT_OF_STOCK: 0, CRITICAL: 1, LOW: 2 }

function averageSoldPerDay(productId: string): number {
  const firstDay = daysFromToday(-AVERAGE_OVER_DAYS).toISOString()
  const unitsSold = db.movements
    .filter((movement) => movement.productId === productId && movement.type === 'SALE')
    .filter((movement) => movement.createdAt >= firstDay)
    .reduce((total, sale) => total - sale.quantityDelta, 0)
  return Math.round((unitsSold / AVERAGE_OVER_DAYS) * 10) / 10
}

function lowStockAlerts(): StockAlert[] {
  const alerts: StockAlert[] = []
  for (const product of db.products) {
    const level = stockLevel(product.currentStock, product.reorderLevel)
    if (product.status === 'ARCHIVED' || level === 'HEALTHY') continue
    const { id, name, sku, currentStock, reorderLevel, costPrice } = product
    alerts.push({
      productId: id,
      productName: name,
      sku,
      currentStock,
      reorderLevel,
      costPrice,
      level,
      soldPerDay: averageSoldPerDay(id),
    })
  }
  return alerts.sort((a, b) => URGENCY[a.level] - URGENCY[b.level])
}

function totalOf(receipts: Receipt[]): number {
  return sum(receipts.map((receipt) => receipt.total))
}

function topProducts(receipts: Receipt[]): DailyReport['topProducts'] {
  const byProduct = new Map<string, DailyReport['topProducts'][number]>()
  for (const item of receipts.flatMap((receipt) => receipt.items)) {
    const { productId, name } = item
    const soFar = byProduct.get(productId) ?? { productId, name, qty: 0, revenue: 0 }
    byProduct.set(productId, {
      ...soFar,
      qty: soFar.qty + item.qty,
      revenue: sum([soFar.revenue, item.lineTotal]),
    })
  }
  return [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5)
}

function dailyReport(date: string): DailyReport {
  const receipts = db.receipts.filter((receipt) => toDateText(new Date(receipt.createdAt)) === date)
  const revenue = totalOf(receipts)
  return {
    date,
    revenue,
    cashTotal: totalOf(receipts.filter((receipt) => receipt.tenderType === 'CASH')),
    cardTotal: totalOf(receipts.filter((receipt) => receipt.tenderType === 'CARD')),
    tax: sum(receipts.map((receipt) => receipt.tax)),
    count: receipts.length,
    averageBasket: receipts.length === 0 ? 0 : Math.round((revenue / receipts.length) * 100) / 100,
    topProducts: topProducts(receipts),
  }
}

export const reportRoutes = [
  route('get', '/alerts/low-stock', 'today.view', lowStockAlerts),
  route('get', '/reports/daily', 'report.view', ({ query }) =>
    dailyReport(query.get('date') ?? ''),
  ),
]
