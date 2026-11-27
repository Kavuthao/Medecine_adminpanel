import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { apiError } from '@/api/client'
import { categories, units, useCreateDrug, useUpdateDrug } from '@/api/hooks'
import type { DrugRow } from '@/api/types'
import { Field } from '@/components/Field'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { DrugInputSchema, type DrugInput } from '@/schemas'

const EMPTY = {
  barcode: '',
  name: '',
  generic_name: '',
  strength: '',
  category_id: 0,
  unit_id: 0,
  sell_price: Number.NaN,
  min_stock: Number.NaN,
  is_active: true,
} as unknown as DrugInput

export function DrugFormDialog({
  open,
  onOpenChange,
  drug,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  drug: DrugRow | null
}) {
  const { t } = useTranslation()
  const { data: cats = [] } = categories.useList()
  const { data: us = [] } = units.useList()
  const create = useCreateDrug()
  const update = useUpdateDrug()
  const form = useForm<DrugInput>({ resolver: zodResolver(DrugInputSchema), defaultValues: EMPTY })
  const { errors } = form.formState

  useEffect(() => {
    if (!open) return
    if (drug) {
      const { id: _id, category_name: _c, unit_name: _u, on_hand: _o, ...rest } = drug
      form.reset(rest)
    } else form.reset(EMPTY)
  }, [open, drug, form])

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      if (drug) await update.mutateAsync({ id: drug.id, ...values })
      else await create.mutateAsync(values)
      onOpenChange(false)
    } catch (e) {
      const err = apiError(e)
      if (err.code === 'duplicate_barcode') form.setError('barcode', { message: 'validation.duplicateBarcode' })
      else form.setError('root', { message: err.message })
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{drug ? t('drug.edit') : t('drug.add')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label={t('drug.name')} htmlFor="d-name" error={errors.name?.message}>
            <Input id="d-name" {...form.register('name')} />
          </Field>
          <Field label={t('drug.generic')} htmlFor="d-generic" optional>
            <Input id="d-generic" {...form.register('generic_name')} />
          </Field>
          <Field label={t('drug.strength')} htmlFor="d-strength" optional>
            <Input id="d-strength" placeholder="500mg" {...form.register('strength')} />
          </Field>
          <Field label={t('drug.barcode')} htmlFor="d-barcode" error={errors.barcode?.message}>
            <Input id="d-barcode" className="font-mono" inputMode="numeric" {...form.register('barcode')} />
          </Field>
          <Field label={t('drug.category')} htmlFor="d-cat" error={errors.category_id?.message}>
            <Controller
              control={form.control}
              name="category_id"
              render={({ field }) => (
                <SelectField
                  id="d-cat"
                  value={field.value}
                  onChange={(v) => field.onChange(Number(v))}
                  options={cats.map((c) => ({ value: String(c.id), label: c.name }))}
                  invalid={!!errors.category_id}
                />
              )}
            />
          </Field>
          <Field label={t('drug.unit')} htmlFor="d-unit" error={errors.unit_id?.message}>
            <Controller
              control={form.control}
              name="unit_id"
              render={({ field }) => (
                <SelectField
                  id="d-unit"
                  value={field.value}
                  onChange={(v) => field.onChange(Number(v))}
                  options={us.map((u) => ({ value: String(u.id), label: u.name }))}
                  invalid={!!errors.unit_id}
                />
              )}
            />
          </Field>
          <Field label={t('drug.sellPrice')} htmlFor="d-price" error={errors.sell_price?.message}>
            <Input
              id="d-price"
              type="number"
              min={0}
              step={100}
              className="tabular"
              {...form.register('sell_price', { valueAsNumber: true })}
            />
          </Field>
          <Field label={t('drug.minStock')} htmlFor="d-min" error={errors.min_stock?.message}>
            <Input
              id="d-min"
              type="number"
              min={0}
              className="tabular"
              {...form.register('min_stock', { valueAsNumber: true })}
            />
          </Field>
          {drug && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Controller
                control={form.control}
                name="is_active"
                render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />}
              />
              {t('common.active')}
            </label>
          )}
          {errors.root && <p className="text-sm text-negative sm:col-span-2">{errors.root.message}</p>}
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
