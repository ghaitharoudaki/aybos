// The supplier directory (UC-09).

import { useState } from 'react'
import { api } from '@/api/client'
import { usePurchases, useSave, useSuppliers } from '@/api/queries'
import type { Supplier } from '@/api/types'
import { Button } from '@/ui/Button'
import { DataTable, type Column } from '@/ui/DataTable'
import { TextField } from '@/ui/fields'
import { PageHeader } from '@/ui/PageHeader'
import { ActiveTag } from '@/ui/tags'
import { useErrorToast, useToast } from '@/ui/toasts'
import { Toolbar } from '@/ui/Toolbar'
import { matchesSearch, useFilters } from '@/ui/useFilters'
import { PAYMENT_TERMS } from './paymentTerms'
import { RemoveSupplierDialog } from './RemoveSupplierDialog'
import { SupplierDialog } from './SupplierDialog'

type OpenDialog =
  { kind: 'new' } | { kind: 'edit'; supplier: Supplier } | { kind: 'remove'; supplier: Supplier }

export function SuppliersPage() {
  const suppliers = useSuppliers()
  const purchases = usePurchases()
  const [openDialog, setOpenDialog] = useState<OpenDialog | null>(null)
  const { filter, setFilter, resetFilters } = useFilters()
  const showToast = useToast()
  const showError = useErrorToast()
  const activate = useSave((supplierId: string) =>
    api.updateSupplier(supplierId, { status: 'ACTIVE' }),
  )

  const allSuppliers = suppliers.data ?? []
  const visibleSuppliers = allSuppliers.filter((supplier) =>
    matchesSearch(filter('search'), supplier.name, supplier.contactPerson, supplier.phone),
  )

  function countOrders(supplier: Supplier): number {
    return (purchases.data ?? []).filter((order) => order.supplierId === supplier.id).length
  }

  async function activateSupplier(supplier: Supplier) {
    try {
      await activate.mutateAsync(supplier.id)
      showToast(`${supplier.name} is active again.`)
    } catch (error) {
      showError(error)
    }
  }

  const columns: Column<Supplier>[] = [
    {
      header: 'Company',
      sortBy: (supplier) => supplier.name,
      cell: (supplier) => (
        <>
          <span className="block font-semibold">{supplier.name}</span>
          <span className="text-sm text-ink-soft">{supplier.contactPerson}</span>
        </>
      ),
    },
    {
      header: 'Contact',
      cell: (supplier) => (
        <>
          <a href={`tel:${supplier.phone}`} dir="ltr" className="text-link block w-fit py-0.5">
            {supplier.phone}
          </a>
          <a
            href={`mailto:${supplier.email}`}
            className="text-link inline-block py-0.5 max-sm:hidden"
          >
            {supplier.email}
          </a>
        </>
      ),
    },
    {
      header: 'Payment',
      hideBelow: 'xl',
      cell: (supplier) => PAYMENT_TERMS[supplier.paymentTerms],
    },
    { header: 'Orders', isNumber: true, hideBelow: 'xl', cell: countOrders },
    {
      header: 'Status',
      hideBelow: 'sm',
      cell: (supplier) => <ActiveTag isActive={supplier.status === 'ACTIVE'} />,
    },
    {
      header: 'Actions',
      cell: (supplier) => (
        <div className="flex flex-wrap gap-x-4">
          <Button
            look="quiet"
            aria-label={`Edit ${supplier.name}`}
            onClick={() => setOpenDialog({ kind: 'edit', supplier })}
          >
            Edit
          </Button>
          {supplier.status === 'ACTIVE' ? (
            <Button
              look="quiet"
              aria-label={`Remove ${supplier.name}`}
              onClick={() => setOpenDialog({ kind: 'remove', supplier })}
            >
              Remove
            </Button>
          ) : (
            <Button
              look="quiet"
              aria-label={`Activate ${supplier.name}`}
              onClick={() => activateSupplier(supplier)}
            >
              Activate
            </Button>
          )}
        </div>
      ),
    },
  ]

  const closeDialog = () => setOpenDialog(null)

  return (
    <>
      <PageHeader
        title="Suppliers"
        actions={
          <Button look="primary" onClick={() => setOpenDialog({ kind: 'new' })}>
            Register supplier
          </Button>
        }
      />
      <Toolbar>
        <TextField
          label="Search suppliers"
          type="search"
          placeholder="Company, contact or phone"
          value={filter('search')}
          onChange={(event) => setFilter('search', event.target.value)}
        />
      </Toolbar>
      <DataTable
        caption="Suppliers"
        noun="suppliers"
        query={suppliers}
        rows={visibleSuppliers}
        totalCount={allSuppliers.length}
        columns={columns}
        firstSortedBy="Company"
        rowKey={(supplier) => supplier.id}
        emptyMessage="No suppliers yet. Add the first one with Register supplier."
        onResetFilters={resetFilters}
      />
      {openDialog?.kind === 'new' && <SupplierDialog onClose={closeDialog} />}
      {openDialog?.kind === 'edit' && (
        <SupplierDialog supplier={openDialog.supplier} onClose={closeDialog} />
      )}
      {openDialog?.kind === 'remove' && (
        <RemoveSupplierDialog
          supplier={openDialog.supplier}
          orderCount={countOrders(openDialog.supplier)}
          onClose={closeDialog}
        />
      )}
    </>
  )
}
