import { zodResolver } from '@hookform/resolvers/zod'
import { ImageUp, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useSettings, useUpdateSettings } from '@/api/hooks'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DrugLabel } from '@/features/labels/DrugLabel'
import { SettingsInputSchema, type SettingsInput } from '@/schemas'
import { useUi } from '@/stores/ui'

const MAX_LOGO = 300 * 1024

export default function ClinicSettingsPage() {
  const { t } = useTranslation()
  const lang = useUi((s) => s.lang)
  const { data } = useSettings()
  const update = useUpdateSettings()
  const [logoError, setLogoError] = useState<string | null>(null)
  const form = useForm<SettingsInput>({ resolver: zodResolver(SettingsInputSchema) })
  const { errors } = form.formState
  const values = useWatch({ control: form.control })

  useEffect(() => {
    if (data) {
      const { id: _id, ...rest } = data
      form.reset(rest)
    }
  }, [data, form])

  function onLogo(file: File) {
    setLogoError(null)
    if (file.size > MAX_LOGO) return setLogoError(t('settings.logoTooBig'))
    const reader = new FileReader()
    reader.onload = () => form.setValue('logo_url', String(reader.result), { shouldDirty: true })
    reader.readAsDataURL(file)
  }

  const submit = form.handleSubmit((v) => update.mutateAsync(v))

  return (
    <>
      <PageHeader title={t('settings.title')} />
      <form onSubmit={submit} noValidate className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div className="flex flex-col gap-6">
          <Panel title={t('settings.clinic')} description={t('settings.clinicHint')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('settings.clinicName')} htmlFor="s-name" error={errors.clinic_name?.message} className="sm:col-span-2">
                <Input id="s-name" {...form.register('clinic_name')} />
              </Field>
              <Field label={t('common.phone')} htmlFor="s-phone">
                <Input id="s-phone" {...form.register('phone')} />
              </Field>
              <Field label={t('common.address')} htmlFor="s-address" className="sm:col-span-2">
                <Input id="s-address" {...form.register('address')} />
              </Field>
              <Field label={t('settings.logo')} hint={t('settings.logoHint')} error={logoError ?? undefined} className="sm:col-span-2">
                <div className="flex items-center gap-3">
                  <div className="grid size-14 place-items-center overflow-hidden rounded-lg border bg-secondary">
                    {values.logo_url ? <img src={values.logo_url} alt="" className="size-full object-contain" /> : <ImageUp className="size-5 text-muted-foreground" strokeWidth={1.5} />}
                  </div>
                  <label className="inline-flex h-9 cursor-pointer items-center rounded-md border px-3 text-sm transition-colors hover:bg-accent">
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      className="sr-only"
                      aria-label={t('settings.logo')}
                      onChange={(e) => {
                        const f = e.target.files?.[0]
                        if (f) onLogo(f)
                        e.target.value = ''
                      }}
                    />
                    {t('common.upload')}
                  </label>
                  {values.logo_url && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => form.setValue('logo_url', '', { shouldDirty: true })}>
                      <X strokeWidth={1.5} /> {t('settings.removeLogo')}
                    </Button>
                  )}
                </div>
              </Field>
            </div>
          </Panel>
          <Panel title={t('settings.alerts')}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('settings.expiryDays')} htmlFor="s-days" hint={t('settings.expiryDaysHint')} error={errors.expiry_alert_days?.message}>
                <Input id="s-days" type="number" min={1} className="tabular" {...form.register('expiry_alert_days', { valueAsNumber: true })} />
              </Field>
              <p className="self-center text-sm text-muted-foreground">{t('settings.minStockHint')}</p>
            </div>
          </Panel>
          <div>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {t('common.save')}
            </Button>
          </div>
        </div>
        <aside className="rounded-xl border bg-secondary/50 p-5 xl:sticky xl:top-20">
          <h2 className="mb-4 text-[15px] font-medium">{t('rx.labelPreview')}</h2>
          <div className="flex justify-center py-2">
            <DrugLabel
              scale={1.12}
              lang={lang}
              clinic={{ clinic_name: values.clinic_name ?? '', phone: values.phone ?? '', address: values.address ?? '', logo_url: values.logo_url ?? '' }}
              patientName="ສົມຊາຍ ພົມມະຈັນ"
              drugName="Para 500"
              genericName="Paracetamol"
              strength="500mg"
              unitName="ເມັດ"
              dose={{ dose_qty: 1, times_per_day: 3, days: 5, meal_timing: 'after' }}
              qty={15}
              lotNo="A2611001"
              expiry="2028-06-30"
              date={new Date().toISOString()}
            />
          </div>
        </aside>
      </form>
    </>
  )
}
