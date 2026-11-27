import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { apiError } from '@/api/client'
import { useAdjustStock } from '@/api/hooks'
import type { LotRow } from '@/api/types'
import { Field } from '@/components/Field'
import { LotChip } from '@/components/LotChip'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { StockAdjustInputSchema, type StockAdjustInput } from '@/schemas'

export function AdjustDialog({
  lot,
  defaultType = 'adjust',
  onOpenChange,
}: {
  lot: LotRow | null
  defaultType?: StockAdjustInput['type']
  onOpenChange: (o: boolean) => void
}) {
  const { t } = useTranslation()
  const adjust = useAdjustStock()
  const form = useForm<StockAdjustInput>({ resolver: zodResolver(StockAdjustInputSchema) })
  const { errors } = form.formState

  useEffect(() => {
    if (lot)
      form.reset({
        lot_id: lot.id,
        type: defaultType,
        qty: defaultType === 'expired' ? lot.qty_remaining : (Number.NaN as unknown as number),
        reason: defaultType === 'expired' ? t('stock.lotStatus.expired') : '',
      })
  }, [lot, defaultType, form, t])

  const submit = form.handleSubmit(async (v) => {
    try {
      await adjust.mutateAsync(v)
      onOpenChange(false)
    } catch (e) {
      const err = apiError(e)
      form.setError('qty', {
        message: err.code === 'negative_stock' ? t('stock.negativeStock', { available: err.available }) : err.message,
      })
    }
  })

  return (
    <Dialog open={!!lot} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t('stock.adjustTitle')}</DialogTitle>
          {lot && (
            <DialogDescription asChild>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-foreground">
                  {lot.drug_name} {lot.strength}
                </span>
                <LotChip lotNo={lot.lot_no} expiry={lot.expiry_date} status={lot.status} />
                <span className="tabular">
                  {t('stock.remaining')} {lot.qty_remaining} {lot.unit_name}
                </span>
              </div>
            </DialogDescription>
          )}
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label={t('stock.adjustType')} htmlFor="a-type">
              <Controller
                control={form.control}
                name="type"
                render={({ field }) => (
                  <SelectField
                    id="a-type"
                    value={field.value}
                    onChange={field.onChange}
                    options={(['adjust', 'expired', 'damaged'] as const).map((v) => ({ value: v, label: t(`stock.movementType.${v}`) }))}
                  />
                )}
              />
            </Field>
            <Field label={t('common.qty')} htmlFor="a-qty" error={errors.qty?.message}>
              <Input id="a-qty" type="number" className="tabular" {...form.register('qty', { valueAsNumber: true })} />
            </Field>
          </div>
          <p className="-mt-2 text-xs text-muted-foreground">{t('stock.adjustHint')}</p>
          <Field label={t('stock.reason')} htmlFor="a-reason" error={errors.reason?.message}>
            <Input id="a-reason" {...form.register('reason')} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={adjust.isPending}>
              {t('common.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
