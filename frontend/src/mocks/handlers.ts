// The mock backend, one file per module. It follows docs/api-contract.md, so switching to the real
// server is only a change of VITE_API_MODE.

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
