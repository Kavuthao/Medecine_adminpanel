import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useActivityLogs, useUsers } from '@/api/hooks'
import type { ActivityLogRow } from '@/api/types'
import { DataTable, type Col } from '@/components/DataTable'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { SelectField } from '@/components/SelectField'
import { Input } from '@/components/ui/input'
import { formatDateTime } from '@/lib/format'

const TABLES = ['users', 'roles', 'drugs', 'categories', 'units', 'suppliers', 'patients', 'purchases', 'drug_lots', 'prescriptions', 'clinic_settings']

function Detail({ detail }: { detail: ActivityLogRow['detail'] }) {
  const { t } = useTranslation()
  if (!detail) return null
  const before = detail.before as Record<string, unknown> | undefined
  const after = detail.after as Record<string, unknown> | undefined
  if (before && after) {
    const changed = Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    return (
      <div className="flex flex-col gap-0.5 font-mono text-xs">
        {changed.slice(0, 4).map((k) => (
          <span key={k} className="text-text-secondary">
            {k}: <span className="text-muted-foreground line-through">{String(before[k])}</span> → <span className="text-foreground">{String(after[k])}</span>
          </span>
        ))}
        {typeof detail.reason === 'string' && <span className="font-sans text-muted-foreground">{detail.reason}</span>}
      </div>
    )
  }
  const summary = Object.entries(detail)
    .filter(([k, v]) => k !== 'after' && typeof v !== 'object')
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ')
  return <span className="font-mono text-xs text-text-secondary">{summary || (after ? t('activity.after') : '')}</span>
}

export default function ActivityLogPage() {
  const { t } = useTranslation()
  const [userId, setUserId] = useState('all')
  const [table, setTable] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const { data: users = [] } = useUsers()
  const { data, isLoading } = useActivityLogs({
    user_id: userId === 'all' ? undefined : userId,
    table_name: table === 'all' ? undefined : table,
    from,
    to,
  })

  const columns = useMemo<Col<ActivityLogRow>[]>(
    () => [
      { accessorKey: 'created_at', header: t('activity.time'), enableGlobalFilter: false, cell: ({ getValue }) => <span className="whitespace-nowrap text-text-secondary tabular">{formatDateTime(getValue<string>())}</span> },
      { accessorKey: 'user_name', header: t('activity.user') },
      { accessorKey: 'action', header: t('activity.action'), cell: ({ getValue }) => t(`activity.actions.${getValue<string>()}`, { defaultValue: getValue<string>() }) },
      { accessorKey: 'table_name', header: t('activity.table'), cell: ({ getValue }) => t(`activity.tables.${getValue<string>()}`, { defaultValue: getValue<string>() }) },
      { accessorKey: 'record_id', header: t('activity.record'), meta: { align: 'right' }, enableGlobalFilter: false, cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<number | null>() ?? '—'}</span> },
      { id: 'detail', header: t('activity.detail'), cell: ({ row }) => <Detail detail={row.original.detail} /> },
    ],
    [t],
  )

  return (
    <>
      <PageHeader title={t('activity.title')} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Field label={t('activity.user')} htmlFor="al-user" className="w-52">
          <SelectField id="al-user" value={userId} onChange={setUserId} options={[{ value: 'all', label: t('common.all') }, ...users.map((u) => ({ value: String(u.id), label: u.full_name }))]} />
        </Field>
        <Field label={t('activity.table')} htmlFor="al-table" className="w-44">
          <SelectField id="al-table" value={table} onChange={setTable} options={[{ value: 'all', label: t('common.all') }, ...TABLES.map((x) => ({ value: x, label: t(`activity.tables.${x}`) }))]} />
        </Field>
        <Field label={t('common.from')} htmlFor="al-from" className="w-40">
          <Input id="al-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label={t('common.to')} htmlFor="al-to" className="w-40">
          <Input id="al-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <DataTable columns={columns} data={data} loading={isLoading} dense pageSize={25} />
    </>
  )
}
