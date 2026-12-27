// What each role sees. This only shapes the screens: the server checks every
// request again and answers 403 on its own.

const ACTIONS = {
  'checkout.use': ['MANAGER', 'CASHIER'],
  'today.view': ['MANAGER', 'INVENTORY', 'PURCHASING'],
  'product.view': ['MANAGER', 'INVENTORY', 'PURCHASING'],
  'product.edit': ['MANAGER', 'INVENTORY'],
  // Selling price and tax rate: both decide what the customer pays.
  'price.edit': ['MANAGER'],
  'category.edit': ['MANAGER'],
  'stock.view': ['MANAGER', 'INVENTORY'],
  'supplier.edit': ['MANAGER', 'PURCHASING'],
  'purchase.view': ['MANAGER', 'INVENTORY', 'PURCHASING'],
  'purchase.create': ['MANAGER', 'PURCHASING'],
  'purchase.decide': ['MANAGER'],
  'purchase.receive': ['MANAGER', 'INVENTORY'],
  'report.view': ['MANAGER'],
  'user.manage': ['MANAGER'],
}

export const can = (role, action) => ACTIONS[action].includes(role)

const NAV = [
  { path: '/today', label: 'Today', action: 'today.view' },
  { path: '/checkout', label: 'Checkout', action: 'checkout.use' },
  { path: '/products', label: 'Products', action: 'product.view' },
  { path: '/inventory', label: 'Inventory', action: 'stock.view' },
  { path: '/purchases', label: 'Purchase orders', action: 'purchase.view' },
  { path: '/suppliers', label: 'Suppliers', action: 'supplier.edit' },
  { path: '/reports', label: 'Daily report', action: 'report.view' },
  { path: '/users', label: 'Users', action: 'user.manage' },
]

export const navFor = (role) => NAV.filter((item) => can(role, item.action))

export const homePath = (role) => navFor(role)[0].path

export const ROLE_LABEL = {
  MANAGER: 'Manager',
  CASHIER: 'Cashier',
  INVENTORY: 'Inventory clerk',
  PURCHASING: 'Purchasing officer',
}
