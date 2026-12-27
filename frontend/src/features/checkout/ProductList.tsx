// Everything the store sells, so that a product without a readable barcode can be found by its name
// or category. Nobody has to know an SKU by heart.

import type { ProductOnSale } from '@/api/types'
import { formatMoney } from '@/domain/money'

interface ProductListProps {
  products: ProductOnSale[]
  categories: string[]
  /** Empty while all categories are shown. */
  chosenCategory: string
  onChooseCategory: (category: string) => void
  onAdd: (product: ProductOnSale) => void
}

export function ProductList(props: ProductListProps) {
  const { products, categories, chosenCategory, onChooseCategory, onAdd } = props
  return (
    <section aria-label="Products">
      <div role="group" aria-label="Category" className="flex flex-wrap gap-2 px-4 pb-4">
        {['', ...categories].map((category) => (
          <button
            key={category}
            type="button"
            aria-pressed={category === chosenCategory}
            onClick={() => onChooseCategory(category)}
            className="min-h-10 rounded-md border border-rail bg-sheet px-3 font-medium hover:border-ink-soft aria-pressed:border-berry aria-pressed:bg-berry-wash aria-pressed:text-berry-deep"
          >
            {category || 'All'}
          </button>
        ))}
      </div>
      {products.length === 0 ? (
        <p role="status" className="border-t border-rail px-4 py-10 text-center">
          No product matches. Check the spelling or choose a category.
        </p>
      ) : (
        <ul className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto border-t border-rail p-4 sm:grid-cols-3 lg:max-h-[calc(100dvh-17rem)] xl:grid-cols-4">
          {products.map((product) => (
            <li key={product.id}>
              <ProductTile product={product} onAdd={() => onAdd(product)} />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ProductTile({ product, onAdd }: { product: ProductOnSale; onAdd: () => void }) {
  const isOut = product.currentStock <= 0
  return (
    <button
      type="button"
      onClick={onAdd}
      className="flex h-full min-h-24 w-full flex-col rounded-md border border-rail bg-sheet p-3 text-start hover:border-berry hover:bg-berry-wash"
    >
      <span className="font-medium leading-snug">{product.name}</span>
      <span className="mt-auto pt-2 text-lg font-semibold">
        {formatMoney(product.sellingPrice)}
      </span>
      <span className={`text-sm ${isOut ? 'font-semibold text-out' : 'text-ink-soft'}`}>
        {isOut ? 'Out of stock' : `${product.currentStock} in stock`}
      </span>
    </button>
  )
}
