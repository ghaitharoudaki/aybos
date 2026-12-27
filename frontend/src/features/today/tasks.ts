// Turns orders and stock alerts into a short list of things that a person should do now. Every
// task says what to do, what happens if you do, and leads straight to the place to do it.

import type { PurchaseOrder, Role, StockAlert } from '@/api/types'
import { dueText, formatDay, todayText } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { daysLeftText, isOnTheWay, nextStep } from '@/domain/restock'
import { newOrderPath } from '@/features/purchases/newOrderPath'

export interface Task {
  id: string
  title: string
  detail: string
  actionLabel: string
  path: string
}

export function findTasks(role: Role, orders: PurchaseOrder[], alerts: StockAlert[]): Task[] {
  return [
    ...(can(role, 'purchase.decide') ? approvalTasks(orders) : []),
    ...(can(role, 'purchase.receive') ? deliveryTasks(orders) : []),
    ...(can(role, 'purchase.create') ? restockTasks(orders, alerts) : []),
    ...(can(role, 'purchase.create') ? draftTasks(orders) : []),
  ]
}

function approvalTasks(orders: PurchaseOrder[]): Task[] {
  return orders
    .filter((order) => order.status === 'PENDING')
    .map((order) => ({
      id: order.id,
      title: `Approve ${order.id} to ${order.supplierName}, ${formatMoney(order.totalCost)}`,
      detail: `${countProducts(order)}, wanted by ${formatDay(order.expectedDate)}. Nothing is ordered until you approve.`,
      actionLabel: 'Review order',
      path: `/purchases/${order.id}`,
    }))
}

function deliveryTasks(orders: PurchaseOrder[]): Task[] {
  return orders
    .filter((order) => isOnTheWay(order) && order.expectedDate <= todayText())
    .map((order) => ({
      id: order.id,
      title: `Receive ${order.id} from ${order.supplierName}`,
      detail: `${countProducts(order)}, ${dueText(order.expectedDate)}. Stock goes up once you record what arrived.`,
      actionLabel: 'Record delivery',
      path: `/purchases/${order.id}/receive`,
    }))
}

function restockTasks(orders: PurchaseOrder[], alerts: StockAlert[]): Task[] {
  const toOrder = alerts.filter((alert) => {
    const { productId, reorderLevel, currentStock } = alert
    return nextStep(productId, reorderLevel, currentStock, orders).kind === 'order'
  })
  if (toOrder.length === 0) return []

  const names = toOrder.map((alert) => {
    const timeLeft = daysLeftText(alert.currentStock, alert.soldPerDay).toLowerCase()
    return `${alert.productName} (${timeLeft})`
  })
  return [
    {
      id: 'restock',
      title: `Order ${toOrder.length} ${toOrder.length === 1 ? 'product' : 'products'} before they run out`,
      detail: `${names.join(', ')}. Nothing is on its way yet.`,
      actionLabel: 'Write the order',
      path: newOrderPath(toOrder.map((alert) => alert.productId)),
    },
  ]
}

function draftTasks(orders: PurchaseOrder[]): Task[] {
  return orders
    .filter((order) => order.status === 'DRAFT')
    .map((order) => ({
      id: order.id,
      title: `Finish the draft ${order.id} to ${order.supplierName}`,
      detail: `${countProducts(order)}. A manager sees it only after you send it.`,
      actionLabel: 'Open draft',
      path: `/purchases/${order.id}`,
    }))
}

function countProducts(order: PurchaseOrder): string {
  return order.items.length === 1 ? '1 product' : `${order.items.length} products`
}
