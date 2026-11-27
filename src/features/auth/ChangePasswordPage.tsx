import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { apiError } from '@/api/client'
import { useChangePassword } from '@/api/hooks'
import { Field } from '@/components/Field'
import { PageHeader } from '@/components/PageHeader'
import { Panel } from '@/components/Panel'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChangePasswordInputSchema, type ChangePasswordInput } from '@/schemas'

export default function ChangePasswordPage() {
  const { t } = useTranslation()
  const change = useChangePassword()
  const form = useForm<ChangePasswordInput>({
    resolver: zodResolver(ChangePasswordInputSchema),
    defaultValues: { current: '', next: '', confirm: '' },
  })
  const { errors } = form.formState
  const submit = form.handleSubmit(async (v) => {
    try {
      await change.mutateAsync(v)
      form.reset()
    } catch (e) {
      const err = apiError(e)
      form.setError('current', { message: err.code === 'wrong_password' ? 'auth.wrongPassword' : err.message })
    }
  })
  return (
    <>
      <PageHeader title={t('nav.changePassword')} />
      <Panel className="max-w-md">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <Field label={t('auth.currentPassword')} htmlFor="cp-current" error={errors.current?.message}>
            <Input id="cp-current" type="password" autoComplete="current-password" {...form.register('current')} />
          </Field>
          <Field label={t('auth.newPassword')} htmlFor="cp-next" error={errors.next?.message}>
            <Input id="cp-next" type="password" autoComplete="new-password" {...form.register('next')} />
          </Field>
          <Field label={t('auth.confirmPassword')} htmlFor="cp-confirm" error={errors.confirm?.message}>
            <Input id="cp-confirm" type="password" autoComplete="new-password" {...form.register('confirm')} />
          </Field>
          <Button type="submit" className="self-start" disabled={form.formState.isSubmitting}>
            {t('common.save')}
          </Button>
        </form>
      </Panel>
    </>
  )
}
