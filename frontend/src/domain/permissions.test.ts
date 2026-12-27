import { can, homePath, navFor } from './permissions'

test('a cashier only gets the checkout', () => {
  expect(navFor('CASHIER').map((n) => n.path)).toEqual(['/checkout'])
  expect(homePath('CASHIER')).toBe('/checkout')
})

test('only a manager approves orders, changes prices, sees sales and manages users', () => {
  for (const action of ['purchase.decide', 'price.edit', 'report.view', 'user.manage'] as const) {
    expect(can('MANAGER', action)).toBe(true)
    for (const role of ['CASHIER', 'INVENTORY', 'PURCHASING'] as const)
      expect(can(role, action)).toBe(false)
  }
})

test('receiving belongs to inventory, ordering to purchasing', () => {
  expect(can('INVENTORY', 'purchase.receive')).toBe(true)
  expect(can('PURCHASING', 'purchase.receive')).toBe(false)
  expect(can('PURCHASING', 'purchase.create')).toBe(true)
  expect(can('INVENTORY', 'purchase.create')).toBe(false)
})
