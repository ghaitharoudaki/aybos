import type { ReactNode } from 'react'
import { createBrowserRouter, Navigate, type RouteObject } from 'react-router-dom'
import { CheckoutPage } from '@/features/checkout/CheckoutPage'
import { InventoryPage } from '@/features/inventory/InventoryPage'
import { LedgerPage } from '@/features/inventory/LedgerPage'
import { ProductsPage } from '@/features/products/ProductsPage'
import { PurchaseFormPage } from '@/features/purchases/PurchaseFormPage'
import { PurchasePage } from '@/features/purchases/PurchasePage'
import { PurchasesPage } from '@/features/purchases/PurchasesPage'
import { ReceivePage } from '@/features/purchases/ReceivePage'
import { DailyReportPage } from '@/features/reports/DailyReportPage'
import { SuppliersPage } from '@/features/suppliers/SuppliersPage'
import { TodayPage } from '@/features/today/TodayPage'
import { UsersPage } from '@/features/users/UsersPage'
import { can, homePath, type Action } from '@/domain/permissions'
import { Layout } from './Layout'
import { CrashPage, NoAccessPage, NotFoundPage } from './MessagePages'
import { useUser } from './session'

/** Every page names the permission it needs. The server checks the same permission again. */
const pages: [path: string, needs: Action, page: ReactNode][] = [
  ['today', 'today.view', <TodayPage />],
  ['checkout', 'checkout.use', <CheckoutPage />],
  ['products', 'product.view', <ProductsPage />],
  ['inventory', 'stock.view', <InventoryPage />],
  ['inventory/:productId', 'stock.view', <LedgerPage />],
  ['purchases', 'purchase.view', <PurchasesPage />],
  ['purchases/new', 'purchase.create', <PurchaseFormPage />],
  ['purchases/:purchaseId', 'purchase.view', <PurchasePage />],
  ['purchases/:purchaseId/edit', 'purchase.create', <PurchaseFormPage />],
  ['purchases/:purchaseId/receive', 'purchase.receive', <ReceivePage />],
  ['suppliers', 'supplier.edit', <SuppliersPage />],
  ['reports', 'report.view', <DailyReportPage />],
  ['users', 'user.manage', <UsersPage />],
]

export function createRouter() {
  const routes: RouteObject[] = [
    {
      element: <Layout />,
      children: [
        {
          errorElement: <CrashPage />,
          children: [
            { index: true, element: <GoHome /> },
            ...pages.map(([path, needs, page]) => ({
              path,
              element: <Guard needs={needs}>{page}</Guard>,
            })),
            { path: '*', element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ]
  return createBrowserRouter(routes)
}

function Guard({ needs, children }: { needs: Action; children: ReactNode }) {
  const user = useUser()
  return can(user.role, needs) ? children : <NoAccessPage />
}

function GoHome() {
  const user = useUser()
  return <Navigate to={homePath(user.role)} replace />
}
