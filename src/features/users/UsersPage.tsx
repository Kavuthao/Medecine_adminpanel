import { KeyRound, Pencil, Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useResetPassword, useUsers } from '@/api/hooks'
import type { UserRow } from '@/api/types'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DataTable, type Col } from '@/components/DataTable'
import { StatusDot } from '@/components/LotChip'
import { PageHeader } from '@/components/PageHeader'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/stores/auth'
import { UserFormDialog } from './UserFormDialog'

export default function UsersPage() {
  const { t } = useTranslation()
  const meId = useAuth((s) => s.user?.id)
  const { data, isLoading } = useUsers()
  const reset = useResetPassword()
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [open, setOpen] = useState(false)
  const [resetting, setResetting] = useState<UserRow | null>(null)
  const [temp, setTemp] = useState<string | null>(null)

  const columns = useMemo<Col<UserRow>[]>(
    () => [
      {
        accessorKey: 'full_name',
        header: t('auth.fullName'),
        cell: ({ row }) => (
          <span className="font-medium">
            {row.original.full_name}
            {row.original.id === meId && <span className="ml-2 text-xs font-normal text-muted-foreground">({t('user.you')})</span>}
          </span>
        ),
      },
      { accessorKey: 'username', header: t('auth.username'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'role_name', header: t('auth.role') },
      { accessorKey: 'phone', header: t('common.phone'), cell: ({ getValue }) => <span className="font-mono text-xs text-text-secondary">{getValue<string>()}</span> },
      {
        accessorKey: 'is_active',
        header: t('common.status'),
        enableGlobalFilter: false,
        cell: ({ getValue }) => (
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <StatusDot tone={getValue<boolean>() ? 'positive' : 'muted'} />
            {getValue<boolean>() ? t('common.active') : t('common.inactive')}
          </span>
        ),
      },
      { accessorKey: 'created_at', header: t('user.createdAt'), enableGlobalFilter: false, cell: ({ getValue }) => <span className="text-text-secondary tabular">{formatDate(getValue<string>())}</span> },
      {
        id: 'actions',
        header: '',
        meta: { align: 'right', className: 'w-24' },
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={`${t('user.resetPassword')} ${row.original.full_name}`} onClick={() => setResetting(row.original)}>
              <KeyRound className="size-4" strokeWidth={1.5} />
            </Button>
            <Button variant="ghost" size="icon-sm" aria-label={`${t('common.edit')} ${row.original.full_name}`} onClick={() => { setEditing(row.original); setOpen(true) }}>
              <Pencil className="size-4" strokeWidth={1.5} />
            </Button>
          </div>
        ),
      },
    ],
    [t, meId],
  )

  return (
    <>
      <PageHeader
        title={t('user.title')}
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true) }}>
            <Plus strokeWidth={1.5} /> {t('user.add')}
          </Button>
        }
      />
      <DataTable columns={columns} data={data} loading={isLoading} />
      <UserFormDialog open={open} onOpenChange={setOpen} user={editing} />
      <ConfirmDialog
        open={!!resetting}
        onOpenChange={(o) => !o && setResetting(null)}
        title={t('user.resetConfirm', { name: resetting?.full_name })}
        onConfirm={async () => {
          if (!resetting) return
          const r = await reset.mutateAsync(resetting.id)
          setTemp(r.temp_password)
        }}
      />
      <Dialog open={!!temp} onOpenChange={(o) => !o && setTemp(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('user.tempPassword')}</DialogTitle>
            <DialogDescription>{t('user.tempHint')}</DialogDescription>
          </DialogHeader>
          <div data-testid="temp-password" className="rounded-lg bg-secondary py-4 text-center font-mono text-xl tracking-wider select-all">
            {temp}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
