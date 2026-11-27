import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import type { ZodType } from 'zod'
import { Field } from '@/components/Field'
import { SelectField, type Option } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

export type CrudField<T> = {
  name: Path<T>
  label: string
  type?: 'text' | 'number' | 'select'
  options?: Option[]
  optional?: boolean
  full?: boolean
}

/** Small create/edit dialog driven by a Zod schema and a field list. */
export function CrudDialog<T extends FieldValues>({
  open,
  onOpenChange,
  title,
  schema,
  fields,
  initial,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  title: string
  schema: ZodType<T, T>
  fields: CrudField<T>[]
  initial: DefaultValues<T>
  onSubmit: (values: T) => Promise<unknown>
}) {
  const { t } = useTranslation()
  const form = useForm<T>({ resolver: zodResolver(schema), defaultValues: initial })
  const { errors } = form.formState

  useEffect(() => {
    if (open) form.reset(initial)
  }, [open, initial, form])

  const submit = form.handleSubmit(async (v) => {
    await onSubmit(v)
    onOpenChange(false)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          {fields.map((f) => {
            const id = `f-${String(f.name)}`
            const err = errors[f.name]?.message as string | undefined
            return (
              <Field key={f.name} label={f.label} htmlFor={id} error={err} optional={f.optional} className={f.full ? 'sm:col-span-2' : undefined}>
                {f.type === 'select' ? (
                  <Controller
                    control={form.control}
                    name={f.name}
                    render={({ field }) => (
                      <SelectField id={id} value={field.value} onChange={field.onChange} options={f.options ?? []} invalid={!!err} />
                    )}
                  />
                ) : (
                  <Input
                    id={id}
                    type={f.type === 'number' ? 'number' : 'text'}
                    className={f.type === 'number' ? 'tabular' : undefined}
                    aria-invalid={!!err || undefined}
                    {...form.register(f.name, f.type === 'number' ? { valueAsNumber: true } : undefined)}
                  />
                )}
              </Field>
            )
          })}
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
