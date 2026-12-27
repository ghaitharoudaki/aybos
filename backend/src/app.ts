// Puts the application together: settings go in, the finished web server comes out.
// Every request passes login check, role check, controller, service and repository, in this order.

import express, { Router } from 'express'
import helmet from 'helmet'
import type { Database } from './database/database.js'
import { ApiError } from './http/ApiError.js'
import { authenticate } from './middleware/authenticate.middleware.js'
import { answerErrors } from './middleware/error.middleware.js'
import { createAuthController } from './modules/auth/AuthController.js'
import { AuthService } from './modules/auth/AuthService.js'
import { JwtProvider } from './modules/auth/JwtProvider.js'
import { createUserController } from './modules/auth/UserController.js'
import { UserService } from './modules/auth/UserService.js'
import { InventoryAdjustmentService } from './modules/inventory/InventoryAdjustmentService.js'
import { createInventoryController } from './modules/inventory/InventoryController.js'
import { StockLedgerService } from './modules/inventory/StockLedgerService.js'
import { createCategoryController } from './modules/products/CategoryController.js'
import { createProductController } from './modules/products/ProductController.js'
import { ProductService } from './modules/products/ProductService.js'
import { CheckoutService } from './modules/sales/CheckoutService.js'
import { createSalesController } from './modules/sales/SalesController.js'
import { GoodsReceivingService } from './modules/purchases/GoodsReceivingService.js'
import { createPurchaseOrderController } from './modules/purchases/PurchaseOrderController.js'
import { PurchaseOrderService } from './modules/purchases/PurchaseOrderService.js'
import { AlertService } from './modules/reports/AlertService.js'
import { createReportController } from './modules/reports/ReportController.js'
import { ReportingService } from './modules/reports/ReportingService.js'
import { createSupplierController } from './modules/suppliers/SupplierController.js'
import { SupplierService } from './modules/suppliers/SupplierService.js'

interface AppOptions {
  database: Database
  jwtSecret: string
}

export function createApp({ database, jwtSecret }: AppOptions) {
  const jwtProvider = new JwtProvider(jwtSecret)
  const api = Router()

  // Open to everyone.
  api.get('/health', async (_request, response) => {
    await database.query('SELECT 1')
    response.json({ status: 'UP', database: 'CONNECTED' })
  })
  api.use(createAuthController(new AuthService(database, jwtProvider)))

  // From here on only signed-in users. Each route also names the roles it is for.
  api.use(authenticate(database, jwtProvider))
  api.use(createUserController(new UserService(database)))
  api.use(createProductController(new ProductService(database)))
  api.use(createCategoryController(database))
  api.use(createSalesController(new CheckoutService(database)))
  api.use(
    createInventoryController(
      new StockLedgerService(database),
      new InventoryAdjustmentService(database),
    ),
  )
  api.use(createSupplierController(new SupplierService(database)))
  api.use(
    createPurchaseOrderController(
      new PurchaseOrderService(database),
      new GoodsReceivingService(database),
    ),
  )
  api.use(createReportController(new AlertService(database), new ReportingService(database)))
  api.use(() => {
    throw new ApiError(404, 'NOT_FOUND', 'This address does not exist.')
  })

  const app = express()
  app.use(helmet())
  app.use(express.json({ limit: '200kb' }))
  app.use('/api/v1', api)
  app.use(answerErrors)
  return app
}
