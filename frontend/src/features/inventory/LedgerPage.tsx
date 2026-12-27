// The full history of one product's stock (UC-07). Entries are only ever added, never changed.

import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useMovements, useProducts } from '@/api/queries'
import type { StockMovement } from '@/api/types'
import { NotFoundPage } from '@/app/MessagePages'
import { formatDateTime } from '@/domain/dates'
import { stockLevel } from '@/domain/stock'
import { Button } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { PageHeader } from '@/ui/PageHeader'
import { StockTag } from '@/ui/tags'
import { MOVEMENT_NAMES } from './movementNames'
import { WriteOffDialog } from './WriteOffDialog'

const columns: Column<StockMovement>[] = [
  { header: 'Time', cell: (movement) => formatDateTime(movement.createdAt) },
  {
    header: 'What happened',
    cell: (movement) => (
      <>
        <span className="block font-semibold">{MOVEMENT_NAMES[movement.type]}</span>
        <span className="text-sm text-ink-soft">{movement.note ?? movement.referenceId}</span>
      </>
    ),
  },
  { header: 'By', hideBelow: 'sm', cell: (movement) => movement.userName },
  {
    header: 'Change',
    isNumber: true,
    cell: (movement) => <Change units={movement.quantityDelta} />,
  },
  {
    header: 'In stock after',
    isNumber: true,
    cell: (movement) => <strong>{movement.balanceAfter}</strong>,
  },
]

export function LedgerPage() {
  const { productId = '' } = useParams()
  const products = useProducts()
  const movements = useMovements(productId)
  const [isWritingOff, setIsWritingOff] = useState(false)

  const product = products.data?.find((candidate) => candidate.id === productId)
  if (products.isSuccess && !product) return <NotFoundPage />

  return (
    <>
      <PageHeader
        backTo={{ path: '/inventory', label: 'Inventory' }}
        title={product?.name ?? 'Stock ledger'}
        detail={
          product && (
            <span className="flex flex-wrap items-center gap-3">
              <span>
                <strong className="text-lg text-ink">{product.currentStock}</strong> in stock,
                reorder at {product.reorderLevel}
              </span>
              <StockTag level={stockLevel(product.currentStock, product.reorderLevel)} />
            </span>
          )
        }
        actions={
          product &&
          product.currentStock > 0 && (
            <Button onClick={() => setIsWritingOff(true)}>Write off stock</Button>
          )
        }
      />
      <DataTable
        caption="Stock movements, newest first"
        noun="movements"
        query={movements}
        rows={movements.data ?? []}
        totalCount={movements.data?.length ?? 0}
        columns={columns}
        rowKey={(movement) => movement.id}
        emptyMessage="No recorded inventory movements. The first delivery or sale will appear here."
      />
      {product && isWritingOff && (
        <WriteOffDialog product={product} onClose={() => setIsWritingOff(false)} />
      )}
    </>
  )
}

function Change({ units }: { units: number }) {
  const isIncrease = units > 0
  return (
    <span className={isIncrease ? 'font-semibold text-ok' : ''}>
      {isIncrease ? '+' : '−'}
      {Math.abs(units)}
    </span>
  )
}
