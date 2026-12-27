// The one table used by every list. It always answers three questions: what is in the list, how
// much of it there is, and if it is empty, why.

import { useState, type ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'
import { errorText } from '@/api/client'
import { Button } from './Button'
import { Notice } from './Notice'

const ROWS_PER_PAGE = 50

export interface Column<Row> {
  header: string
  cell: (row: Row) => ReactNode
  /** Numbers are aligned to the end, so their digits line up. */
  isNumber?: boolean
  /** Makes the column sortable by this value. */
  sortBy?: (row: Row) => string | number
  /** Less important columns give way on small screens. */
  hideBelow?: 'sm' | 'xl' | '2xl'
}

interface DataTableProps<Row> {
  /** Says what the table shows. Read out by screen readers. */
  caption: string
  /** The plural of one row, for example "products". Used in "1–50 of 80 products". */
  noun: string
  query: Pick<UseQueryResult<unknown>, 'isPending' | 'isError' | 'error' | 'refetch'>
  /** The rows that match the filters. */
  rows: Row[]
  /** How many rows exist without any filter. */
  totalCount: number
  columns: Column<Row>[]
  rowKey: (row: Row) => string
  /** The column the list is sorted by at first. Leave it out to keep the server's order. */
  firstSortedBy?: string
  /** Shown when nothing exists yet. */
  emptyMessage: ReactNode
  onResetFilters?: () => void
}

interface Sorting {
  header: string
  isDescending: boolean
}

export function DataTable<Row>(props: DataTableProps<Row>) {
  const { caption, noun, query, rows, totalCount, columns, rowKey } = props
  const [sorting, setSorting] = useState<Sorting | null>(
    props.firstSortedBy ? { header: props.firstSortedBy, isDescending: false } : null,
  )
  const [requestedPage, setRequestedPage] = useState(0)

  if (query.isPending) return <TableSkeleton columnCount={columns.length} />
  if (query.isError) {
    return (
      <Notice tone="error" action={<Button onClick={() => query.refetch()}>Reload</Button>}>
        {errorText(query.error)}
      </Notice>
    )
  }
  if (totalCount === 0) {
    return <div className="panel px-6 py-12 text-center">{props.emptyMessage}</div>
  }
  if (rows.length === 0) {
    return (
      <div className="space-y-4 panel px-6 py-12 text-center">
        <p role="status">
          No {singular(noun)} matches these filters. There are {totalCount} in total.
        </p>
        <Button onClick={props.onResetFilters}>Reset filters</Button>
      </div>
    )
  }

  const sortedRows = sortRows(rows, columns, sorting)
  const lastPage = Math.ceil(rows.length / ROWS_PER_PAGE) - 1
  const page = Math.min(requestedPage, lastPage)
  const firstIndex = page * ROWS_PER_PAGE
  const visibleRows = sortedRows.slice(firstIndex, firstIndex + ROWS_PER_PAGE)

  function sortByColumn(header: string) {
    const isSameColumn = sorting?.header === header
    setSorting({ header, isDescending: isSameColumn && !sorting.isDescending })
  }

  return (
    <div className="panel">
      <table className="w-full">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-rail text-sm text-ink-soft">
          <tr>
            {columns.map((column) => (
              <HeaderCell
                key={column.header}
                column={column}
                sorting={sorting}
                onSort={() => sortByColumn(column.header)}
              />
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row) => (
            <tr key={rowKey(row)} className="border-b border-rail hover:bg-floor/60">
              {columns.map((column) => (
                <td key={column.header} className={`px-3 py-2.5 sm:px-4 ${columnClasses(column)}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <footer className="flex min-h-12 flex-wrap items-center justify-between gap-3 px-4 py-2 text-sm">
        <p role="status">
          {firstIndex + 1}–{firstIndex + visibleRows.length} of {rows.length} {noun}
          {rows.length < totalCount && ` (${totalCount} without filters)`}
        </p>
        {lastPage > 0 && (
          <div className="flex gap-2">
            <Button onClick={() => setRequestedPage(Math.max(0, page - 1))}>Previous</Button>
            <Button onClick={() => setRequestedPage(Math.min(lastPage, page + 1))}>Next</Button>
          </div>
        )}
      </footer>
    </div>
  )
}

interface HeaderCellProps<Row> {
  column: Column<Row>
  sorting: Sorting | null
  onSort: () => void
}

function HeaderCell<Row>({ column, sorting, onSort }: HeaderCellProps<Row>) {
  const isSorted = sorting?.header === column.header
  const direction = isSorted && sorting.isDescending ? 'descending' : 'ascending'
  return (
    <th
      scope="col"
      aria-sort={isSorted ? direction : undefined}
      className={`px-3 py-2 sm:px-4 ${columnClasses(column)}`}
    >
      {column.sortBy ? (
        <button
          type="button"
          onClick={onSort}
          className="font-semibold underline-offset-4 hover:underline"
        >
          {column.header}
          {isSorted && <span aria-hidden> {sorting.isDescending ? '▼' : '▲'}</span>}
        </button>
      ) : (
        column.header
      )}
    </th>
  )
}

function columnClasses<Row>({ isNumber, hideBelow }: Column<Row>): string {
  const alignment = isNumber ? 'text-end' : 'text-start'
  if (hideBelow === 'sm') return `${alignment} max-sm:hidden`
  if (hideBelow === 'xl') return `${alignment} max-xl:hidden`
  if (hideBelow === '2xl') return `${alignment} max-2xl:hidden`
  return alignment
}

function sortRows<Row>(rows: Row[], columns: Column<Row>[], sorting: Sorting | null): Row[] {
  const sortBy = columns.find((column) => column.header === sorting?.header)?.sortBy
  if (!sortBy) return rows
  const sorted = rows.toSorted((a, b) => {
    const [first, second] = [sortBy(a), sortBy(b)]
    if (typeof first === 'number' && typeof second === 'number') return first - second
    return String(first).localeCompare(String(second))
  })
  return sorting!.isDescending ? sorted.reverse() : sorted
}

function singular(noun: string): string {
  return noun.replace(/s$/, '')
}

function TableSkeleton({ columnCount }: { columnCount: number }) {
  return (
    <div role="status" aria-label="Loading" className="panel p-4">
      {Array.from({ length: 8 }, (_, row) => (
        <div key={row} className="flex gap-6 py-3">
          {Array.from({ length: columnCount }, (_, column) => (
            <div key={column} className="skeleton h-5 flex-1" />
          ))}
        </div>
      ))}
    </div>
  )
}
