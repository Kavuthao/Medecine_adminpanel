import dayjs from 'dayjs'
import { Plus } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { patients } from '@/api/hooks'
import { CrudDialog } from '@/components/CrudDialog'
import { DataTable, type Col } from '@/components/DataTable'
import { PageHeader } from '@/components/PageHeader'
import { RowActions } from '@/components/RowActions'
import { Button } from '@/components/ui/button'
import { PatientInputSchema, type Patient, type PatientInput } from '@/schemas'

export const EMPTY_PATIENT = { full_name: '', gender: 'F', birth_year: Number.NaN, phone: '' } as unknown as PatientInput

export function usePatientFields() {
  const { t } = useTranslation()
  return [
    { name: 'full_name' as const, label: t('auth.fullName'), full: true },
    {
      name: 'gender' as const,
      label: t('patient.gender'),
      type: 'select' as const,
      options: [
        { value: 'F', label: t('patient.genders.F') },
        { value: 'M', label: t('patient.genders.M') },
      ],
    },
    { name: 'birth_year' as const, label: t('patient.birthYear'), type: 'number' as const },
    { name: 'phone' as const, label: t('common.phone'), optional: true, full: true },
  ]
}

export default function PatientsPage() {
  const { t } = useTranslation()
  const { data, isLoading } = patients.useList()
  const create = patients.useCreate()
  const update = patients.useUpdate()
  const fields = usePatientFields()
  const [editing, setEditing] = useState<Patient | null>(null)
  const [open, setOpen] = useState(false)
  const year = dayjs().year()

  const columns = useMemo<Col<Patient>[]>(
    () => [
      { accessorKey: 'full_name', header: t('auth.fullName'), cell: ({ getValue }) => <span className="font-medium">{getValue<string>()}</span> },
      { accessorKey: 'gender', header: t('patient.gender'), enableGlobalFilter: false, cell: ({ getValue }) => t(`patient.genders.${getValue<'M' | 'F'>()}`) },
      { id: 'age', accessorFn: (p) => year - p.birth_year, header: t('patient.age'), meta: { align: 'right' }, enableGlobalFilter: false },
      { accessorKey: 'phone', header: t('common.phone'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      {
        id: 'actions',
        header: '',
        meta: { className: 'w-16' },
        cell: ({ row }) => <RowActions label={row.original.full_name} onEdit={() => { setEditing(row.original); setOpen(true) }} />,
      },
    ],
    [t, year],
  )
  const initial = useMemo(() => {
    if (!editing) return EMPTY_PATIENT
    const { id: _id, ...rest } = editing
    return rest
  }, [editing])

  return (
    <>
      <PageHeader
        title={t('patient.title')}
        actions={
          <Button onClick={() => { setEditing(null); setOpen(true) }}>
            <Plus strokeWidth={1.5} /> {t('patient.add')}
          </Button>
        }
      />
      <DataTable columns={columns} data={data} loading={isLoading} searchPlaceholder={t('rx.searchPatient')} />
      <CrudDialog
        open={open}
        onOpenChange={setOpen}
        title={editing ? t('patient.edit') : t('patient.add')}
        schema={PatientInputSchema}
        initial={initial}
        fields={fields}
        onSubmit={(v) => (editing ? update.mutateAsync({ id: editing.id, ...v }) : create.mutateAsync(v))}
      />
    </>
  )
}
