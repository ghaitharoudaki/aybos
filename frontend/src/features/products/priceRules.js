// FR-04: a selling price below cost needs a manager who confirms it.

import { formatMoney, parseAmount } from '@/domain/money'

export function isBelowCost(sellingPrice, costPrice) {
  const selling = parseAmount(sellingPrice)
  const cost = parseAmount(costPrice)
  return selling !== null && cost !== null && selling < cost
}

export function findPriceProblem(text) {
  const amount = parseAmount(text)
  if (amount === null || amount === 0) return 'Enter a price, for example 120 or 85.50.'
  return null
}

export function findBelowCostProblem(costPrice, isManager, isConfirmed) {
  const cost = formatMoney(parseAmount(costPrice) ?? 0)
  if (!isManager) return `This is below the cost of ${cost}. Only a manager can set such a price.`
  if (!isConfirmed) return `This is below the cost of ${cost}. Tick the box below to confirm it.`
  return null
}
