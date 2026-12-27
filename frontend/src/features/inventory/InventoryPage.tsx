// Stock on hand for every product (UC-07). The product name leads to its ledger.

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useProducts } from '@/api/queries'
import type { Product } from '@/api/types'
import { stockLevel } from '@/domain/stock'
import { Button } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { SelectField, TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { StockTag } from '@/ui/tags'
import { Toolbar } from '@/ui/Toolbar'
import { matchesSearch, useFilters } from '@/ui/useFilters'
import { WriteOffDialog } from './WriteOffDialog'

const levelOf = (product: Product) => stockLevel(product.currentStock, product.reorderLevel)

function matchesLevel(product: Product, wanted: string): boolean {
  if (wanted === 'reorder') return levelOf(product) !== 'HEALTHY'
  if (wanted === 'out') return levelOf(product) === 'OUT_OF_STOCK'
  return true
}

export function InventoryPage() {
  const products = useProducts()
  const [productToWriteOff, setProductToWriteOff] = useState<Product | null>(null)
  const { filter, setFilter, resetFilters } = useFilters()

  const activeProducts = (products.data ?? []).filter((product) => product.status === 'ACTIVE')
  const visibleProducts = activeProducts.filter(
    (product) =>
      matchesLevel(product, filter('level')) &&
      matchesSearch(filter('search'), product.name, product.sku, product.barcode),
  )

  const columns: Column<Product>[] = [
    {
      header: 'Product',
      sortBy: (product) => product.name,
      cell: (product) => (
        <>
          <Link
            to={`/inventory/${product.id}`}
            className="font-semibold text-berry underline underline-offset-4"
          >
            {product.name}
          </Link>
          <span className="block text-sm text-ink-soft">{product.sku}</span>
        </>
      ),
    },
    {
      header: 'Category',
      hideBelow: 'lg',
      sortBy: (product) => product.categoryName,
      cell: (product) => product.categoryName,
    },
    {
      header: 'In stock',
      isNumber: true,
      sortBy: (product) => product.currentStock,
      cell: (product) => <strong className="text-lg">{product.currentStock}</strong>,
    },
    {
      header: 'Reorder at',
      isNumber: true,
      hideBelow: 'sm',
      sortBy: (product) => product.reorderLevel,
      cell: (product) => product.reorderLevel,
    },
    { header: 'Level', cell: (product) => <StockTag level={levelOf(product)} /> },
    {
      header: 'Actions',
      hideBelow: 'sm',
      cell: (product) =>
        product.currentStock > 0 && (
          <Button
            look="quiet"
            aria-label={`Write off ${product.name}`}
            onClick={() => setProductToWriteOff(product)}
          >
            Write off
          </Button>
        ),
    },
  ]

  return (
    <>
      <PageHeader title="Inventory" detail="Open a product to see every change to its stock" />
      <Toolbar>
        <TextField
          label="Search inventory"
          type="search"
          placeholder="Name, SKU or barcode"
          value={filter('search')}
          onChange={(event) => setFilter('search', event.target.value)}
        />
        <SelectField
          label="Stock level"
          value={filter('level')}
          onChange={(event) => setFilter('level', event.target.value)}
        >
          <option value="">All levels</option>
          <option value="reorder">Needs reordering</option>
          <option value="out">Out of stock</option>
        </SelectField>
      </Toolbar>
      <DataTable
        caption="Stock on hand"
        noun="products"
        query={products}
        rows={visibleProducts}
        totalCount={activeProducts.length}
        columns={columns}
        firstSortedBy="Product"
        rowKey={(product) => product.id}
        emptyMessage="No products yet. Register them on the Products page first."
        onResetFilters={resetFilters}
      />
      {productToWriteOff && (
        <WriteOffDialog product={productToWriteOff} onClose={() => setProductToWriteOff(null)} />
      )}
    </>
  )
}
