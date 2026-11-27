import { zodResolver } from '@hookform/resolvers/zod'
import dayjs from 'dayjs'
import { Plus, X } from 'lucide-react'
import { useMemo } from 'react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { suppliers, useDrugs, usePurchases, useReceivePurchase } from '@/api/hooks'
import type { PurchaseRow } from '@/api/types'
import { Combobox } from '@/components/Combobox'
import { DataTable, type Col } from '@/components/DataTable'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate, formatKip } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PurchaseInputSchema, type PurchaseInput } from '@/schemas'

const NEW_LOT = { drug_id: 0, lot_no: '', expiry_date: '', cost_price: Number.NaN, qty_received: Number.NaN }

export default function ReceivePage() {
  const { t } = useTranslation()
  const { data: sups = [] } = suppliers.useList()
  const { data: drugs = [] } = useDrugs({ active: 1 })
  const { data: purchases, isLoading } = usePurchases()
  const receive = useReceivePurchase()
  const form = useForm<PurchaseInput>({
    resolver: zodResolver(PurchaseInputSchema),
    defaultValues: { supplier_id: 0, invoice_no: '', purchase_date: dayjs().format('YYYY-MM-DD'), lots: [NEW_LOT] },
  })
  const { fields, append, remove } = useFieldArray({ control: form.control, name: 'lots' })
  const lots = useWatch({ control: form.control, name: 'lots' })
  const { errors } = form.formState
  const total = (lots ?? []).reduce(
    (a, l) => a + (Number.isFinite(l.cost_price) ? l.cost_price : 0) * (Number.isFinite(l.qty_received) ? l.qty_received : 0),
    0,
  )

  const onSubmit = form.handleSubmit(async (v) => {
    await receive.mutateAsync(v)
    form.reset({ supplier_id: v.supplier_id, invoice_no: '', purchase_date: v.purchase_date, lots: [NEW_LOT] })
  })

  const drugItems = useMemo(
    () =>
      drugs.map((d) => ({
        value: d.id,
        label: `${d.name} ${d.strength}`,
        keywords: [d.generic_name, d.barcode],
        render: (
          <span>
            <span className="font-medium">{d.name}</span> <span className="text-text-secondary">{d.strength}</span>
          </span>
        ),
      })),
    [drugs],
  )

  const columns = useMemo<Col<PurchaseRow>[]>(
    () => [
      { accessorKey: 'purchase_date', header: t('stock.purchaseDate'), cell: ({ getValue }) => <span className="tabular">{formatDate(getValue<string>())}</span> },
      { accessorKey: 'invoice_no', header: t('stock.invoiceNo'), cell: ({ getValue }) => <span className="font-mono text-xs">{getValue<string>()}</span> },
      { accessorKey: 'supplier_name', header: t('stock.supplier') },
      { accessorKey: 'lot_count', header: t('reports.lots'), meta: { align: 'right' }, enableGlobalFilter: false },
      { accessorKey: 'total_cost', header: t('stock.totalCost'), meta: { align: 'right' }, enableGlobalFilter: false, cell: ({ getValue }) => formatKip(getValue<number>()) },
      { accessorKey: 'created_by_name', header: t('stock.by'), cell: ({ getValue }) => <span className="text-text-secondary">{getValue<string>()}</span> },
    ],
    [t],
  )

  return (
    <>
      <PageHeader title={t('stock.receiveTitle')} description={t('stock.receiveHint')} />
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
        <Panel>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label={t('stock.supplier')} htmlFor="p-sup" error={errors.supplier_id?.message}>
              <Controller
                control={form.control}
                name="supplier_id"
                render={({ field }) => (
                  <SelectField
                    id="p-sup"
                    value={field.value}
                    onChange={(v) => field.onChange(Number(v))}
                    options={sups.map((s) => ({ value: String(s.id), label: s.name }))}
                    invalid={!!errors.supplier_id}
                  />
                )}
              />
            </Field>
            <Field label={t('stock.invoiceNo')} htmlFor="p-inv" error={errors.invoice_no?.message}>
              <Input id="p-inv" className="font-mono" {...form.register('invoice_no')} />
            </Field>
            <Field label={t('stock.purchaseDate')} htmlFor="p-date" error={errors.purchase_date?.message}>
              <Input id="p-date" type="date" {...form.register('purchase_date')} />
            </Field>
          </div>
        </Panel>

        <Panel bodyClassName="p-0">
          <div className="hidden grid-cols-[28px_minmax(0,2.2fr)_minmax(0,1fr)_150px_120px_96px_120px_36px] gap-3 border-b px-5 py-2.5 text-xs text-muted-foreground lg:grid">
            <span />
            <span>{t('rx.drug')}</span>
            <span>{t('stock.lotNo')}</span>
            <span>{t('stock.expiry')}</span>
            <span className="text-right">{t('stock.costPrice')}</span>
            <span className="text-right">{t('stock.qtyReceived')}</span>
            <span className="text-right">{t('stock.lineTotal')}</span>
            <span />
          </div>
          {fields.map((f, i) => {
            const e = errors.lots?.[i]
            const l = lots?.[i]
            const line = l && Number.isFinite(l.cost_price) && Number.isFinite(l.qty_received) ? l.cost_price * l.qty_received : null
            const n = i + 1
            return (
              <div
                key={f.id}
                role="group"
                aria-label={t('stock.lotRow', { n })}
                className="grid grid-cols-2 gap-3 border-b px-5 py-3 last:border-0 lg:grid-cols-[28px_minmax(0,2.2fr)_minmax(0,1fr)_150px_120px_96px_120px_36px] lg:items-center"
              >
                <span className="hidden font-mono text-xs text-muted-foreground lg:block">{n}</span>
                <div className="col-span-2 lg:col-span-1">
                  <Controller
                    control={form.control}
                    name={`lots.${i}.drug_id`}
                    render={({ field }) => (
                      <Combobox
                        label={`${t('rx.drug')} ${n}`}
                        value={field.value}
                        onChange={field.onChange}
                        items={drugItems}
                        invalid={!!e?.drug_id}
                        placeholder={t('rx.chooseDrug')}
                        searchPlaceholder={t('rx.searchDrug')}
                      />
                    )}
                  />
                </div>
                <Input aria-label={t('stock.lotNo')} placeholder={t('stock.lotNo')} aria-invalid={!!e?.lot_no || undefined} className="font-mono" {...form.register(`lots.${i}.lot_no`)} />
                <Input aria-label={t('stock.expiry')} type="date" aria-invalid={!!e?.expiry_date || undefined} {...form.register(`lots.${i}.expiry_date`)} />
                <Input
                  aria-label={t('stock.costPrice')}
                  placeholder={t('stock.costPrice')}
                  type="number"
                  min={0}
                  aria-invalid={!!e?.cost_price || undefined}
                  className="text-right tabular"
                  {...form.register(`lots.${i}.cost_price`, { valueAsNumber: true })}
                />
                <Input
                  aria-label={t('stock.qtyReceived')}
                  placeholder={t('stock.qtyReceived')}
                  type="number"
                  min={1}
                  aria-invalid={!!e?.qty_received || undefined}
                  className="text-right tabular"
                  {...form.register(`lots.${i}.qty_received`, { valueAsNumber: true })}
                />
                <span className={cn('text-right text-sm tabular', line === null && 'text-muted-foreground')}>
                  {line === null ? '—' : formatKip(line)}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={fields.length === 1}
                  onClick={() => remove(i)}
                  aria-label={`${t('rx.removeItem')} ${n}`}
                >
                  <X className="size-4" strokeWidth={1.5} />
                </Button>
              </div>
            )
          })}
          <div className="flex flex-col gap-3 border-t px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <Button type="button" variant="outline" onClick={() => append(NEW_LOT)}>
              <Plus strokeWidth={1.5} /> {t('stock.addLot')}
            </Button>
            <div className="flex items-center gap-4">
              {form.formState.isSubmitted && Object.keys(errors).length > 0 && (
                <span role="alert" className="text-sm text-negative">
                  {t('validation.invalid')}
                </span>
              )}
              <span className="text-sm text-text-secondary">{t('stock.totalCost')}</span>
              <span data-testid="purchase-total" className="text-lg font-medium tabular">
                {formatKip(total)}
              </span>
              <Button type="submit" disabled={receive.isPending}>
                {t('stock.receiveTitle')}
              </Button>
            </div>
          </div>
        </Panel>
      </form>

      <h2 className="mt-10 mb-3 text-[15px] font-medium">{t('stock.recentPurchases')}</h2>
      <DataTable columns={columns} data={purchases} loading={isLoading} pageSize={10} />
    </>
  )
}
