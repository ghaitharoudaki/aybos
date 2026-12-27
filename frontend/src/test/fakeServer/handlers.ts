// A stand-in for the backend, so that the screens can be tested without a server and a database.
// Only the tests use it. It follows docs/api-contract.md, one file per module.

import { inventoryRoutes } from './routes/inventory'
import { productRoutes } from './routes/products'
import { purchaseRoutes } from './routes/purchases'
import { reportRoutes } from './routes/reports'
import { salesRoutes } from './routes/sales'
import { supplierRoutes } from './routes/suppliers'
import { userRoutes } from './routes/users'

export const handlers = [
  ...userRoutes,
  ...productRoutes,
  ...salesRoutes,
  ...inventoryRoutes,
  ...supplierRoutes,
  ...purchaseRoutes,
  ...reportRoutes,
]
