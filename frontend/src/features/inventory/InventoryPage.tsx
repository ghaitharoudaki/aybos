// The stock room (UC-07): the products on the left, the chosen one on the right. On a small screen
// only one of the two fits, so choosing a product replaces the list.

import { Link, useLocation, useParams } from 'react-router-dom'
import { useProducts } from '@/api/queries'
import type { Product } from '@/api/types'
import { stockLevel, type StockLevel } from '@/domain/stock'
import { Button, buttonClasses } from '@/ui/Button'
import { SelectField, TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { PageError, PageLoading } from '@/ui/PageStates'
import { StockBar } from '@/ui/StockBar'
import { stockLevelName } from '@/ui/tags'
import { matchesSearch, useFilters } from '@/ui/useFilters'
import { ProductStock } from './ProductStock'

const URGENCY: Record<StockLevel, number> = { OUT_OF_STOCK: 0, CRITICAL: 1, LOW: 2, HEALTHY: 3 }

const LEVEL_COLOURS: Record<StockLevel, string> = {
  OUT_OF_STOCK: 'text-out',
  CRITICAL: 'text-critical',
  LOW: 'text-low',
  HEALTHY: 'text-ok',
}

const levelOf = (product: Product) => stockLevel(product.currentStock, product.reorderLevel)

function matchesLevel(product: Product, wanted: string): boolean {
  if (wanted === 'reorder') return levelOf(product) !== 'HEALTHY'
  if (wanted === 'out') return levelOf(product) === 'OUT_OF_STOCK'
  return true
}

function byUrgency(a: Product, b: Product): number {
  return URGENCY[levelOf(a)] - URGENCY[levelOf(b)] || a.name.localeCompare(b.name)
}

export function InventoryPage() {
  const { productId } = useParams()
  const products = useProducts()
  const { filter, setFilter, resetFilters } = useFilters()

  if (products.isPending) return <PageLoading />
  if (products.isError) {
    return <PageError error={products.error} onReload={() => products.refetch()} />
  }

  const activeProducts = products.data.filter((product) => product.status === 'ACTIVE')
  const visibleProducts = activeProducts
    .filter((product) => matchesLevel(product, filter('level')))
    .filter(({ name, sku, barcode }) => matchesSearch(filter('search'), name, sku, barcode))
    .toSorted(byUrgency)

  // Large screens always show a product. Without a choice it is the most urgent one.
  const chosenProduct = products.data.find((product) => product.id === productId)
  const shownProduct = chosenProduct ?? visibleProducts[0]
  const hasChosen = chosenProduct !== undefined

  return (
    <>
      <PageHeader
        title="Inventory"
        detail={`${visibleProducts.length} of ${activeProducts.length} products, the most urgent first`}
      />
      <div className="panel lg:grid lg:grid-cols-[21rem_1fr]">
        <div className={`border-rail lg:border-e ${hasChosen ? 'max-lg:hidden' : ''}`}>
          <div className="space-y-3 border-b border-rail p-4">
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
          </div>
          {visibleProducts.length === 0 ? (
            <div className="space-y-3 p-6 text-center">
              <p role="status">No product matches these filters.</p>
              <Button onClick={resetFilters}>Reset filters</Button>
            </div>
          ) : (
            <ProductList products={visibleProducts} shownId={shownProduct?.id} />
          )}
        </div>
        <div className={`min-w-0 p-4 lg:p-6 ${hasChosen ? '' : 'max-lg:hidden'}`}>
          <Link to="/inventory" className={`${buttonClasses()} mb-4 lg:hidden`}>
            Back to all products
          </Link>
          {shownProduct && <ProductStock key={shownProduct.id} product={shownProduct} />}
        </div>
      </div>
    </>
  )
}

function ProductList({ products, shownId }: { products: Product[]; shownId?: string }) {
  const { search } = useLocation()
  return (
    <ul aria-label="Products" className="space-y-0.5 p-2 lg:max-h-[70vh] lg:overflow-y-auto">
      {products.map((product) => {
        const level = levelOf(product)
        const isShown = product.id === shownId
        return (
          <li key={product.id}>
            <Link
              // Keeps the filters while moving from product to product.
              to={{ pathname: `/inventory/${product.id}`, search }}
              aria-current={isShown || undefined}
              className={`block rounded-md border px-3 py-2 ${isShown ? 'border-rail bg-floor' : 'border-transparent hover:bg-floor'}`}
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="font-medium">{product.name}</span>
                <span className="font-medium">{product.currentStock}</span>
              </span>
              <span className={`mb-1.5 block text-sm ${LEVEL_COLOURS[level]}`}>
                {stockLevelName(level)}
              </span>
              <StockBar stock={product.currentStock} reorderLevel={product.reorderLevel} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
