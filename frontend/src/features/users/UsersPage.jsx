// Employee accounts and their roles (UC-02).

import { useState } from 'react'
import { api } from '@/api/client'
import { useSave, useUsers } from '@/api/queries'
import { ROLE_LABEL } from '@/domain/permissions'
import { Button } from '@/ui/Button'
import { DataTable } from '@/ui/DataTable'
import { PageHeader } from '@/ui/PageHeader'
import { ActiveTag } from '@/ui/tags'
import { useErrorToast, useToast } from '@/ui/toasts'
import { UserDialog } from './UserDialog'

export function UsersPage() {
  const users = useUsers()
  const [openDialog, setOpenDialog] = useState(null)
  const setStatus = useSetAccountStatus()

  const columns = [
    {
      header: 'Name',
      sortBy: (account) => account.fullName,
      cell: (account) => (
        <>
          <span className="block font-semibold">{account.fullName}</span>
          <span className="text-sm text-ink-soft">{account.username}</span>
        </>
      ),
    },
    {
      header: 'Role',
      sortBy: (account) => ROLE_LABEL[account.role],
      cell: (account) => ROLE_LABEL[account.role],
    },
    {
      header: 'Status',
      hideBelow: 'sm',
      cell: (account) => <ActiveTag isActive={account.status === 'ACTIVE'} />,
    },
    {
      header: 'Actions',
      cell: (account) => {
        const isActive = account.status === 'ACTIVE'
        const actionName = isActive ? 'Deactivate' : 'Activate'
        return (
          <div className="flex flex-wrap gap-x-4">
            <Button
              look="quiet"
              aria-label={`Edit ${account.fullName}`}
              onClick={() => setOpenDialog({ kind: 'edit', account })}
            >
              Edit
            </Button>
            <Button
              look="quiet"
              aria-label={`${actionName} ${account.fullName}`}
              onClick={() => setStatus(account, isActive ? 'INACTIVE' : 'ACTIVE')}
            >
              {actionName}
            </Button>
          </div>
        )
      },
    },
  ]

  const closeDialog = () => setOpenDialog(null)

  return (
    <>
      <PageHeader
        title="Users"
        actions={
          <Button look="primary" onClick={() => setOpenDialog({ kind: 'new' })}>
            Add user
          </Button>
        }
      />
      <DataTable
        caption="Employee accounts"
        noun="users"
        query={users}
        rows={users.data ?? []}
        totalCount={users.data?.length ?? 0}
        columns={columns}
        firstSortedBy="Name"
        rowKey={(account) => account.id}
        emptyMessage="No users yet."
      />
      {openDialog?.kind === 'new' && <UserDialog onClose={closeDialog} />}
      {openDialog?.kind === 'edit' && (
        <UserDialog account={openDialog.account} onClose={closeDialog} />
      )}
    </>
  )
}

/** Accounts are never deleted, so old receipts keep their cashier. This is reversible. */
function useSetAccountStatus() {
  const showToast = useToast()
  const showError = useErrorToast()
  const update = useSave((change) => api.updateUser(change.id, { status: change.status }))

  return async function setStatus(account, status) {
    try {
      await update.mutateAsync({ id: account.id, status })
      const result = status === 'ACTIVE' ? 'can sign in again' : 'can no longer sign in'
      showToast(`${account.fullName} ${result}.`, () => void setStatus(account, account.status))
    } catch (error) {
      showError(error)
    }
  }
}
