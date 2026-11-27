import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { useUpdateProfile } from '@/api/hooks'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { formatDate } from '@/lib/format'
import { ProfileInputSchema, type ProfileInput } from '@/schemas'
import { useAuth } from '@/stores/auth'

export default function ProfilePage() {
  const { t } = useTranslation()
  const { user, role_name, login } = useAuth()
  const update = useUpdateProfile()
  const form = useForm<ProfileInput>({ resolver: zodResolver(ProfileInputSchema) })
  const { errors } = form.formState

  useEffect(() => {
    if (user) form.reset({ full_name: user.full_name, phone: user.phone })
  }, [user, form])

  const submit = form.handleSubmit(async (v) => {
    const res = await update.mutateAsync(v)
    login(res)
  })

  if (!user) return null
  return (
    <>
      <PageHeader title={t('nav.profile')} />
      <div className="grid max-w-3xl items-start gap-6 md:grid-cols-[minmax(0,1fr)_240px]">
        <Panel>
          <form onSubmit={submit} noValidate className="flex flex-col gap-4">
            <Field label={t('auth.fullName')} htmlFor="pf-name" error={errors.full_name?.message}>
              <Input id="pf-name" {...form.register('full_name')} />
            </Field>
            <Field label={t('common.phone')} htmlFor="pf-phone" error={errors.phone?.message}>
              <Input id="pf-phone" {...form.register('phone')} />
            </Field>
            <Button type="submit" className="self-start" disabled={form.formState.isSubmitting}>
              {t('common.save')}
            </Button>
          </form>
        </Panel>
        <Panel>
          <dl className="grid gap-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">{t('auth.username')}</dt>
              <dd className="font-mono">{user.username}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t('auth.role')}</dt>
              <dd>{role_name}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t('auth.memberSince')}</dt>
              <dd className="tabular">{formatDate(user.created_at)}</dd>
            </div>
          </dl>
        </Panel>
      </div>
    </>
  )
}
