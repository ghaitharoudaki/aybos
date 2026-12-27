// The catalogue (UC-03, UC-04).

import { useState } from 'react'
import { api } from '@/api/client'
import { useCategories, useProducts, useSave } from '@/api/queries'
import type { Product } from '@/api/types'
import { useUser } from '@/app/session'
import { config } from '@/config'
import { formatMoney } from '@/domain/money'
import { can } from '@/domain/permissions'
import { stockLevel } from '@/domain/stock'
import { Button } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { SelectField, TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { ActiveTag, StockTag } from '@/ui/tags'
import { useErrorToast, useToast } from '@/ui/toasts'
import { Toolbar } from '@/ui/Toolbar'
import { matchesSearch, useFilters } from '@/ui/useFilters'
import { CategoriesDialog } from './CategoriesDialog'
import { PriceDialog } from './PriceDialog'
import { ProductDialog } from './ProductDialog'

type OpenDialog =
  | { kind: 'new' }
  | { kind: 'categories' }
  | { kind: 'edit'; product: Product }
  | { kind: 'price'; product: Product }

export function ProductsPage() {
  const user = useUser()
  const canEdit = can(user.role, 'product.edit')
  const canChangePrice = can(user.role, 'price.edit')
  const products = useProducts()
  const categories = useCategories()
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null)
  const { filter, setFilter, resetFilters } = useFilters()
  const setStatus = useSetProductStatus()

  const showsArchived = filter('status') === 'archived'
  const allProducts = products.data ?? []
  const visibleProducts = allProducts.filter((product) => {
    const isWantedStatus = (product.status === 'ARCHIVED') === showsArchived
    const isWantedCategory = !filter('category') || product.categoryId === filter('category')
    const { name, sku, barcode } = product
    return isWantedStatus && isWantedCategory && matchesSearch(filter('search'), name, sku, barcode)
  })

  const columns: Column<Product>[] = [
    {
      header: 'Product',
      sortBy: (product) => product.name,
      cell: (product) => (
        <>
          <span className="block font-semibold">{product.name}</span>
          <span className="text-sm text-ink-soft">{product.sku}</span>
        </>
      ),
    },
    { header: 'Barcode', hideBelow: '2xl', cell: (product) => product.barcode },
    {
      header: 'Category',
      hideBelow: 'xl',
      sortBy: (product) => product.categoryName,
      cell: (product) => product.categoryName,
    },
    {
      header: 'Cost',
      isNumber: true,
      hideBelow: 'xl',
      sortBy: (product) => product.costPrice,
      cell: (product) => formatMoney(product.costPrice),
    },
    {
      header: 'Price',
      isNumber: true,
      sortBy: (product) => product.sellingPrice,
      cell: (product) => <strong>{formatMoney(product.sellingPrice)}</strong>,
    },
    {
      header: 'Stock',
      isNumber: true,
      hideBelow: 'sm',
      sortBy: (product) => product.currentStock,
      cell: (product) => product.currentStock,
    },
    {
      header: 'Status',
      hideBelow: 'sm',
      cell: (product) =>
        product.status === 'ARCHIVED' ? (
          <ActiveTag isActive={false} inactiveText="Archived" />
        ) : (
          <StockTag level={stockLevel(product.currentStock, product.reorderLevel)} />
        ),
    },
  ]

  if (canEdit) {
    columns.push({
      header: 'Actions',
      cell: (product) => {
        if (product.status === 'ARCHIVED') {
          return (
            <Button look="quiet" onClick={() => setStatus(product, 'ACTIVE')}>
              Restore
            </Button>
          )
        }
        return (
          <div className="flex flex-wrap gap-x-4">
            {canChangePrice && (
              <Button
                look="quiet"
                aria-label={`Change price of ${product.name}`}
                onClick={() => setOpenDialog({ kind: 'price', product })}
              >
                Change price
              </Button>
            )}
            <Button
              look="quiet"
              aria-label={`Edit ${product.name}`}
              onClick={() => setOpenDialog({ kind: 'edit', product })}
            >
              Edit
            </Button>
          </div>
        )
      },
    })
  }

  const closeDialog = () => setOpenDialog(null)

  return (
    <>
      <PageHeader
        title="Products"
        detail={`Prices in ${config.currency}, before tax`}
        actions={
          <>
            {can(user.role, 'category.edit') && (
              <Button onClick={() => setOpenDialog({ kind: 'categories' })}>Categories</Button>
            )}
            {canEdit && (
              <Button look="primary" onClick={() => setOpenDialog({ kind: 'new' })}>
                New product
              </Button>
            )}
          </>
        }
      />
      <Toolbar>
        <TextField
          label="Search products"
          type="search"
          placeholder="Name, SKU or barcode"
          value={filter('search')}
          onChange={(event) => setFilter('search', event.target.value)}
        />
        <SelectField
          label="Category"
          value={filter('category')}
          onChange={(event) => setFilter('category', event.target.value)}
        >
          <option value="">All categories</option>
          {categories.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Show"
          value={filter('status')}
          onChange={(event) => setFilter('status', event.target.value)}
        >
          <option value="">On sale</option>
          <option value="archived">Archived</option>
        </SelectField>
      </Toolbar>
      <DataTable
        caption="Products with price and stock"
        noun="products"
        query={products}
        rows={visibleProducts}
        totalCount={allProducts.length}
        columns={columns}
        firstSortedBy="Product"
        rowKey={(product) => product.id}
        emptyMessage="No products yet. Add the first one with New product."
        onResetFilters={resetFilters}
      />

      {openDialog?.kind === 'new' && <ProductDialog onClose={closeDialog} />}
      {openDialog?.kind === 'edit' && (
        <ProductDialog
          product={openDialog.product}
          onClose={closeDialog}
          onArchive={() => {
            closeDialog()
            void setStatus(openDialog.product, 'ARCHIVED')
          }}
        />
      )}
      {openDialog?.kind === 'price' && (
        <PriceDialog product={openDialog.product} onClose={closeDialog} />
      )}
      {openDialog?.kind === 'categories' && <CategoriesDialog onClose={closeDialog} />}
    </>
  )
}

/** Archiving needs no question first, because it can be undone. */
function useSetProductStatus() {
  const showToast = useToast()
  const showError = useErrorToast()
  const update = useSave((change: { id: string; status: Product['status'] }) =>
    api.updateProduct(change.id, { status: change.status }),
  )

  return async function setStatus(product: Product, status: Product['status']) {
    try {
      await update.mutateAsync({ id: product.id, status })
      const message =
        status === 'ARCHIVED' ? 'archived. It can no longer be sold' : 'is on sale again'
      const previousStatus = status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED'
      showToast(`${product.name} ${message}.`, () => void setStatus(product, previousStatus))
    } catch (error) {
      showError(error)
    }
  }
}
