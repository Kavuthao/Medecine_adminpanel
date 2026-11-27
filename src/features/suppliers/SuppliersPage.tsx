import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { apiError } from '@/api/client'
import { suppliers } from '@/api/hooks'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CrudDialog } from '@/components/CrudDialog'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { RowActions } from '@/components/RowActions'
import { Button } from '@/components/ui/button'
import { SupplierInputSchema, type Supplier, type SupplierInput } from '@/schemas'

const EMPTY: SupplierInput = { name: '', phone: '', address: '' }

export default function SuppliersPage() {
  const { t } = useTranslation()
  const { data, isLoading } = suppliers.useList()
  const create = suppliers.useCreate()
  const update = suppliers.useUpdate()
  const remove = suppliers.useDelete()
  const [editing, setEditing] = useState<Supplier | null>(null)
  const [open, setOpen] = useState(false)
  const [deleting, setDeleting] = useState<Supplier | null>(null)

  const columns = useMemo<Col<Supplier>[]>(
    () => [
      { accessorKey: 'name', header: t('common.name'), cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
      { accessorKey: 'phone', header: t('common.phone'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'address', header: t('common.address'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
      {
        id: 'actions',
        header: '',
        meta: { className: 'w-24' },
        cell: ({ row }) => (
          <RowActions
            label={row.original.name}
            onEdit={() => {
              setEditing(row.original)
              setOpen(true)
            }}
            onDelete={() => setDeleting(row.original)}
          />
        ),
      },
    ],
    [t],
  )

  const initial = useMemo(() => (editing ? { name: editing.name, phone: editing.phone, address: editing.address } : EMPTY), [editing])

  return (
    <>
      <PageHeader
        title={t('supplier.title')}
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true) }}>
            <Plus strokeWidth={1.5} /> {t('supplier.add')}
          </Button>
        }
      />
      <DataTable columns={columns} data={data} loading={isLoading} />
      <CrudDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? t('supplier.edit') : t('supplier.add')}
        schema={SupplierInputSchema}
        initial={initial}
        fields={[
          { name: 'name', label: t('common.name'), full: true },
          { name: 'phone', label: t('common.phone'), optional: true },
          { name: 'address', label: t('common.address'), optional: true },
        ]}
        onSubmit={(v) => (editing ? update.mutateAsync({ id: editing.id, ...v }) : create.mutateAsync(v))}
      />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`${t('common.delete')} ${deleting?.name ?? ''}?`}
        destructive
        confirmLabel={t('common.delete')}
        onConfirm={() => deleting && remove.mutate(deleting.id, { onError: (e) => apiError(e) })}
      />
    </>
  )
}
