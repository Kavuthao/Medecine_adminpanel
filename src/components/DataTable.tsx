import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type PaginationState,
  type RowData,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Search } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { EmptyState } from './EmptyState'

export const tableFeatureSet = tableFeatures({
  rowSortingFeature,
  columnFilteringFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text, datetime: sortFn_datetime },
  filterFns: { includesString: filterFn_includesString },
})

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- columns mix value types
export type Col<T extends RowData> = ColumnDef<typeof tableFeatureSet, T, any> & {
  meta?: { align?: 'right' | 'center'; className?: string }
}

const EMPTY: never[] = []

export function DataTable<T extends RowData>({
  columns,
  data,
  loading,
  searchable = true,
  searchPlaceholder,
  toolbar,
  pageSize = 20,
  onRowClick,
  rowClassName,
  emptyText,
  initialSort,
  dense,
}: {
  columns: Col<T>[]
  data: T[] | undefined
  loading?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  toolbar?: ReactNode
  pageSize?: number
  onRowClick?: (row: T) => void
  rowClassName?: (row: T) => string | undefined
  emptyText?: string
  initialSort?: SortingState
  dense?: boolean
}) {
  const { t } = useTranslation()
  const [globalFilter, setGlobalFilter] = useState('')
  const [sorting, setSorting] = useState<SortingState>(initialSort ?? [])
  const [pagination, setPagination] = useState<PaginationState>({ pageIndex: 0, pageSize })

  const table = useTable<typeof tableFeatureSet, T>({
    features: tableFeatureSet,
    columns,
    data: data ?? (EMPTY as T[]),
    state: { globalFilter, sorting, pagination },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    globalFilterFn: 'includesString',
  })

  const rows = table.getRowModel().rows
  const total = table.getFilteredRowModel().rows.length
  const pages = Math.max(1, table.getPageCount())

  return (
    <div className="rounded-xl border bg-card">
      {(searchable || toolbar) && (
        <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center">
          {searchable && (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                strokeWidth={1.5}
                aria-hidden
              />
              <Input
                value={globalFilter}
                onChange={(e) => {
                  setGlobalFilter(e.target.value)
                  setPagination((p) => ({ ...p, pageIndex: 0 }))
                }}
                placeholder={searchPlaceholder ?? t('common.search')}
                aria-label={searchPlaceholder ?? t('common.search')}
                className="h-9 pl-8"
              />
            </div>
          )}
          {toolbar && <div className="flex flex-1 flex-wrap items-center gap-2 sm:justify-end">{toolbar}</div>}
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b">
                {group.headers.map((header) => {
                  const meta = (header.column.columnDef as Col<T>).meta
                  const canSort = header.column.getCanSort()
                  const dir = header.column.getIsSorted()
                  return (
                    <th
                      key={header.id}
                      className={cn(
                        'h-10 px-4 text-left align-middle text-xs font-normal whitespace-nowrap text-muted-foreground',
                        meta?.align === 'right' && 'text-right',
                        meta?.align === 'center' && 'text-center',
                        meta?.className,
                      )}
                      aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}
                    >
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className={cn(
                            'inline-flex items-center gap-1 transition-colors hover:text-foreground',
                            meta?.align === 'right' && 'flex-row-reverse',
                          )}
                        >
                          <table.FlexRender header={header} />
                          {dir === 'asc' && <ArrowUp className="size-3" aria-hidden />}
                          {dir === 'desc' && <ArrowDown className="size-3" aria-hidden />}
                        </button>
                      ) : (
                        <table.FlexRender header={header} />
                      )}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 6 }, (_, i) => (
                <tr key={i} className="border-b last:border-0">
                  {columns.map((_, j) => (
                    <td key={j} className="h-12 px-4">
                      <Skeleton className="h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))}
            {!loading &&
              rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(
                    'border-b transition-colors last:border-0',
                    onRowClick && 'cursor-pointer hover:bg-secondary/60',
                    rowClassName?.(row.original),
                  )}
                >
                  {row.getAllCells().map((cell) => {
                    const meta = (cell.column.columnDef as Col<T>).meta
                    return (
                      <td
                        key={cell.id}
                        className={cn(
                          'px-4 align-middle',
                          dense ? 'h-10' : 'h-12',
                          meta?.align === 'right' && 'text-right tabular',
                          meta?.align === 'center' && 'text-center',
                          meta?.className,
                        )}
                      >
                        <table.FlexRender cell={cell} />
                      </td>
                    )
                  })}
                </tr>
              ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && (
          <EmptyState title={globalFilter ? t('common.noResults') : (emptyText ?? t('common.empty'))} />
        )}
      </div>
      {!loading && total > pagination.pageSize && (
        <div className="flex items-center justify-between gap-2 border-t px-4 py-2.5 text-xs text-muted-foreground">
          <span className="tabular">{t('common.rows', { count: total })}</span>
          <div className="flex items-center gap-1">
            <span className="mr-2 tabular">
              {t('common.page', { page: pagination.pageIndex + 1, pages })}
            </span>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label={t('common.prev')}
            >
              <ChevronLeft className="size-4" strokeWidth={1.5} />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label={t('common.next')}
            >
              <ChevronRight className="size-4" strokeWidth={1.5} />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
