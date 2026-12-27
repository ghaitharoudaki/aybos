// Turns orders and stock alerts into a short list of things that a person should do now. Every
// task says what to do, what happens if you do, and leads straight to the place to do it.

import { dueText, formatDay, todayText } from '@/domain/dates'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { daysLeftText, isOnTheWay, nextStep } from '@/domain/restock'
import { newOrderPath } from '@/features/purchases/newOrderPath'

export function findTasks(role, orders, alerts) {
  const tasks = []
  if (can(role, 'purchase.decide')) tasks.push(...approvalTasks(orders))
  if (can(role, 'purchase.receive')) tasks.push(...deliveryTasks(orders))
  if (can(role, 'purchase.create')) {
    tasks.push(...restockTasks(orders, alerts))
    tasks.push(...draftTasks(orders))
  }
  return tasks
}

function approvalTasks(orders) {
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

function deliveryTasks(orders) {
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

function restockTasks(orders, alerts) {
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

function draftTasks(orders) {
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

function countProducts(order) {
  return order.items.length === 1 ? '1 product' : `${order.items.length} products`
}
