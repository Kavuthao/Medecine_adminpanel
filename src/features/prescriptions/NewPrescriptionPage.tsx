import { zodResolver } from '@hookform/resolvers/zod'
import dayjs from 'dayjs'
import { Plus, UserPlus, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Controller, useFieldArray, useForm, useFormState, useWatch, type Control } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { patients, useCreatePrescription, useDrugs, useSettings } from '@/api/hooks'
import type { DrugRow } from '@/api/types'
import { Combobox } from '@/components/Combobox'
import { CrudDialog } from '@/components/CrudDialog'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { calcTotalQty } from '@/domain/dosing'
import { DrugLabel } from '@/features/labels/DrugLabel'
import { EMPTY_PATIENT, usePatientFields } from '@/features/patients/PatientsPage'
import { formatNumber } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  PatientInputSchema,
  PrescriptionInputSchema,
  type MealTiming,
  type PrescriptionInput,
} from '@/schemas'
import { useUi } from '@/stores/ui'

type FormValues = PrescriptionInput
const NEW_ITEM = {
  drug_id: 0,
  dose_qty: Number.NaN,
  times_per_day: Number.NaN,
  days: Number.NaN,
  meal_timing: undefined as unknown as MealTiming,
  note: '',
}
const MEALS: MealTiming[] = ['before', 'after', 'with', 'none']

function MealPicker({ value, onChange, invalid, label }: { value?: MealTiming; onChange: (m: MealTiming) => void; invalid?: boolean; label: string }) {
  const { t } = useTranslation()
  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-invalid={invalid || undefined}
      className={cn('grid h-9 grid-cols-4 rounded-md border border-input p-0.5', invalid && 'border-destructive')}
    >
      {MEALS.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={cn(
            'rounded-[5px] px-1 text-xs whitespace-nowrap text-text-secondary transition-colors hover:text-foreground',
            value === m && 'bg-primary text-primary-foreground hover:text-primary-foreground',
          )}
        >
          {t(`rx.mealTiming.${m}`)}
        </button>
      ))}
    </div>
  )
}

function ItemRow({
  index,
  control,
  drugs,
  register,
  remove,
  canRemove,
  onFocus,
  active,
}: {
  index: number
  control: Control<FormValues>
  drugs: DrugRow[]
  register: ReturnType<typeof useForm<FormValues>>['register']
  remove: () => void
  canRemove: boolean
  onFocus: () => void
  active: boolean
}) {
  const { t } = useTranslation()
  const item = useWatch({ control, name: `items.${index}` })
  const { errors } = useFormState({ control })
  const err = errors.items?.[index]
  const drug = drugs.find((d) => d.id === item?.drug_id)
  const qty =
    item && item.dose_qty > 0 && item.times_per_day > 0 && item.days > 0
      ? calcTotalQty(item.dose_qty, item.times_per_day, item.days)
      : null
  const label = `${t('rx.drug')} ${index + 1}`
  const stockLow = drug && qty !== null && qty > drug.on_hand

  return (
    <div
      role="group"
      aria-label={label}
      onFocusCapture={onFocus}
      className={cn('rounded-lg border p-4 transition-colors', active ? 'border-foreground/20 bg-card' : 'bg-card/60')}
    >
      <div className="flex items-start gap-3">
        <span className="mt-2 w-5 shrink-0 font-mono text-xs text-muted-foreground tabular">{index + 1}</span>
        <div className="grid min-w-0 flex-1 gap-3">
          <div className="flex gap-2">
            <Controller
              control={control}
              name={`items.${index}.drug_id`}
              render={({ field }) => (
                <Combobox
                  label={label}
                  value={field.value}
                  onChange={field.onChange}
                  invalid={!!err?.drug_id}
                  placeholder={t('rx.chooseDrug')}
                  searchPlaceholder={t('rx.searchDrug')}
                  renderValue={() =>
                    drug && (
                      <span>
                        <span className="font-medium">{drug.name}</span>{' '}
                        <span className="text-text-secondary">{drug.strength}</span>
                      </span>
                    )
                  }
                  items={drugs.map((d) => ({
                    value: d.id,
                    label: `${d.name} ${d.strength}`,
                    keywords: [d.generic_name, d.barcode],
                    render: (
                      <div className="flex w-full items-center justify-between gap-3">
                        <span className="min-w-0">
                          <span className="font-medium">{d.name}</span> <span className="text-text-secondary">{d.strength}</span>
                          <span className="block truncate text-xs text-muted-foreground">{d.generic_name}</span>
                        </span>
                        <span className={cn('shrink-0 font-mono text-xs tabular', d.on_hand <= 0 ? 'text-negative' : 'text-muted-foreground')}>
                          {d.on_hand <= 0 ? t('rx.outOfStock') : `${formatNumber(d.on_hand)} ${d.unit_name}`}
                        </span>
                      </div>
                    ),
                  }))}
                />
              )}
            />
            {canRemove && (
              <Button type="button" variant="ghost" size="icon" onClick={remove} aria-label={`${t('rx.removeItem')} ${label}`}>
                <X className="size-4" strokeWidth={1.5} />
              </Button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(3,minmax(0,88px))_minmax(0,1fr)]">
            {(
              [
                ['dose_qty', 'rx.dose', 0.5, drug?.unit_name],
                ['times_per_day', 'rx.timesPerDay', 1],
                ['days', 'rx.daysCount', 1],
              ] as const
            ).map(([name, key, step, suffix]) => {
              const id = `i${index}-${name}`
              const invalid = !!err?.[name]
              return (
                <div key={name} className="flex flex-col gap-1">
                  <label htmlFor={id} className="text-xs text-muted-foreground">
                    {t(key)}
                  </label>
                  <div className="relative">
                    <Input
                      id={id}
                      type="number"
                      inputMode="decimal"
                      min={step}
                      step={step}
                      aria-invalid={invalid || undefined}
                      className={cn('tabular', suffix && 'pr-10')}
                      {...register(`items.${index}.${name}`, { valueAsNumber: true })}
                    />
                    {suffix && (
                      <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-xs text-muted-foreground">
                        {suffix}
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
            <div className="col-span-3 flex flex-col gap-1 sm:col-span-1">
              <span className="text-xs text-muted-foreground">{t('rx.meal')}</span>
              <Controller
                control={control}
                name={`items.${index}.meal_timing`}
                render={({ field }) => (
                  <MealPicker label={`${t('rx.meal')} ${index + 1}`} value={field.value} onChange={field.onChange} invalid={!!err?.meal_timing} />
                )}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input
              placeholder={t('rx.noteLabel')}
              aria-label={`${t('rx.noteLabel')} ${index + 1}`}
              className="h-8 text-sm sm:flex-1"
              {...register(`items.${index}.note`)}
            />
            <div className="flex items-baseline gap-2 text-sm sm:justify-end">
              <span className="text-muted-foreground">{t('rx.totalQty')}</span>
              <span data-testid="total-qty" className={cn('font-mono font-medium tabular', stockLow && 'text-negative')}>
                {qty ?? '—'}
              </span>
              {drug && <span className="text-xs text-muted-foreground">{drug.unit_name}</span>}
            </div>
          </div>
          {stockLow && (
            <p className="text-xs text-negative" role="status">
              {t('rx.notEnough', { qty: formatNumber(drug.on_hand) })}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

export default function NewPrescriptionPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const lang = useUi((s) => s.lang)
  const { data: drugs = [] } = useDrugs({ active: 1 })
  const { data: pts = [] } = patients.useList()
  const { data: settings } = useSettings()
  const createPatient = patients.useCreate()
  const create = useCreatePrescription()
  const patientFields = usePatientFields()
  const [addingPatient, setAddingPatient] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const year = dayjs().year()

  const form = useForm<FormValues>({
    resolver: zodResolver(PrescriptionInputSchema),
    defaultValues: { patient_id: 0, items: [NEW_ITEM] },
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'items' })
  const patientId = useWatch({ control: form.control, name: 'patient_id' })
  const items = useWatch({ control: form.control, name: 'items' })
  const { errors, isSubmitted } = form.formState
  const hasErrors = isSubmitted && Object.keys(errors).length > 0

  const patient = pts.find((p) => p.id === patientId)
  const previewItem = items?.[Math.min(activeIndex, (items?.length ?? 1) - 1)]
  const previewDrug = drugs.find((d) => d.id === previewItem?.drug_id)

  const onSubmit = form.handleSubmit(async (values) => {
    const rx = await create.mutateAsync(values)
    navigate(`/prescriptions/${rx.id}`)
  })

  const patientItems = useMemo(
    () =>
      pts.map((p) => ({
        value: p.id,
        label: p.full_name,
        keywords: [p.phone],
        render: (
          <div className="flex w-full items-center justify-between gap-3">
            <span>{p.full_name}</span>
            <span className="font-mono text-xs text-muted-foreground">
              {t(`patient.genders.${p.gender}`)} · {t('rx.age', { age: year - p.birth_year })}
            </span>
          </div>
        ),
      })),
    [pts, t, year],
  )

  return (
    <>
      <PageHeader title={t('rx.new')} />
      <form onSubmit={onSubmit} noValidate className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-6">
          <Panel title={t('rx.patient')}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="sm:w-96">
                <Controller
                  control={form.control}
                  name="patient_id"
                  render={({ field }) => (
                    <Combobox
                      label={t('rx.patient')}
                      value={field.value}
                      onChange={field.onChange}
                      items={patientItems}
                      invalid={!!errors.patient_id}
                      placeholder={t('rx.choosePatient')}
                      searchPlaceholder={t('rx.searchPatient')}
                    />
                  )}
                />
              </div>
              <Button type="button" variant="ghost" onClick={() => setAddingPatient(true)}>
                <UserPlus strokeWidth={1.5} /> {t('rx.newPatient')}
              </Button>
              {patient && (
                <span className="text-sm text-text-secondary sm:ml-auto">
                  {t(`patient.genders.${patient.gender}`)} · {t('rx.age', { age: year - patient.birth_year })}
                  {patient.phone && <span className="ml-2 font-mono text-xs">{patient.phone}</span>}
                </span>
              )}
            </div>
          </Panel>

          <Panel title={t('rx.items')} bodyClassName="flex flex-col gap-3 px-5 pb-5">
            {fields.map((f, i) => (
              <ItemRow
                key={f.id}
                index={i}
                control={form.control}
                drugs={drugs}
                register={form.register}
                remove={() => remove(i)}
                canRemove={fields.length > 1}
                onFocus={() => setActiveIndex(i)}
                active={i === activeIndex}
              />
            ))}
            <Button
              type="button"
              variant="outline"
              className="self-start"
              onClick={() => {
                append(NEW_ITEM)
                setActiveIndex(fields.length)
              }}
            >
              <Plus strokeWidth={1.5} /> {t('rx.addItem')}
            </Button>
          </Panel>

          <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end">
            {hasErrors && (
              <p role="alert" className="text-sm text-negative sm:mr-auto">
                {t('rx.incomplete')}
              </p>
            )}
            <Button type="button" variant="outline" onClick={() => navigate('/prescriptions')}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" className="h-10 px-6" disabled={create.isPending}>
              {t('rx.save')}
            </Button>
          </div>
        </div>

        <aside className="xl:sticky xl:top-20">
          <div className="rounded-xl border bg-secondary/50 p-5">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="text-[15px] font-medium">{t('rx.labelPreview')}</h2>
              <span className="font-mono text-xs text-muted-foreground">
                {Math.min(activeIndex, fields.length - 1) + 1} / {fields.length}
              </span>
            </div>
            <div className="flex justify-center py-4">
              <DrugLabel
                scale={1.12}
                lang={lang}
                clinic={settings ?? { clinic_name: '', phone: '', address: '', logo_url: '' }}
                patientName={patient?.full_name ?? ''}
                drugName={previewDrug?.name ?? ''}
                genericName={previewDrug?.generic_name}
                strength={previewDrug?.strength ?? ''}
                unitName={previewDrug?.unit_name ?? ''}
                dose={{
                  dose_qty: previewItem?.dose_qty > 0 ? previewItem.dose_qty : 0,
                  times_per_day: previewItem?.times_per_day > 0 ? previewItem.times_per_day : 0,
                  days: previewItem?.days > 0 ? previewItem.days : 0,
                  meal_timing: previewItem?.meal_timing ?? 'none',
                }}
                qty={
                  previewItem?.dose_qty > 0 && previewItem.times_per_day > 0 && previewItem.days > 0
                    ? calcTotalQty(previewItem.dose_qty, previewItem.times_per_day, previewItem.days)
                    : 0
                }
                note={previewItem?.note}
                date={new Date().toISOString()}
              />
            </div>
          </div>
        </aside>
      </form>

      <CrudDialog
        open={addingPatient}
        onOpenChange={setAddingPatient}
        title={t('rx.newPatient')}
        schema={PatientInputSchema}
        initial={EMPTY_PATIENT}
        fields={patientFields}
        onSubmit={async (v) => {
          const p = await createPatient.mutateAsync(v)
          form.setValue('patient_id', p.id, { shouldValidate: isSubmitted })
        }}
      />
    </>
  )
}
