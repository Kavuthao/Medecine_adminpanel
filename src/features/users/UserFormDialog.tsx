import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { apiError } from '@/api/client'
import { useCreateUser, useRoles, useUpdateUser } from '@/api/hooks'
import type { UserRow } from '@/api/types'
import { Field } from '@/components/Field'
import { SelectField } from '@/components/SelectField'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { UserCreateInputSchema, UserUpdateInputSchema, type UserCreateInput } from '@/schemas'

export function UserFormDialog({ open, onOpenChange, user }: { open: boolean; onOpenChange: (o: boolean) => void; user: UserRow | null }) {
  const { t } = useTranslation()
  const { data: roles = [] } = useRoles()
  const create = useCreateUser()
  const update = useUpdateUser()
  const form = useForm<UserCreateInput>({
    resolver: zodResolver((user ? UserUpdateInputSchema : UserCreateInputSchema) as typeof UserCreateInputSchema),
  })
  const { errors } = form.formState

  useEffect(() => {
    if (!open) return
    form.reset(
      user
        ? { role_id: user.role_id, username: user.username, full_name: user.full_name, phone: user.phone, is_active: user.is_active, password: '' }
        : { role_id: 0, username: '', full_name: '', phone: '', is_active: true, password: '' },
    )
  }, [open, user, form])

  const submit = form.handleSubmit(async (v) => {
    try {
      if (user) {
        const { password: _p, ...rest } = v
        await update.mutateAsync({ id: user.id, ...rest })
      } else await create.mutateAsync(v)
      onOpenChange(false)
    } catch (e) {
      const err = apiError(e)
      if (err.code === 'duplicate_username') form.setError('username', { message: 'validation.duplicateUsername' })
      else form.setError('root', { message: err.message })
    }
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{user ? t('user.edit') : t('user.add')}</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label={t('auth.fullName')} htmlFor="u-name" error={errors.full_name?.message} className="sm:col-span-2">
            <Input id="u-name" {...form.register('full_name')} />
          </Field>
          <Field label={t('auth.username')} htmlFor="u-username" error={errors.username?.message}>
            <Input id="u-username" className="font-mono" autoComplete="off" {...form.register('username')} />
          </Field>
          <Field label={t('auth.role')} htmlFor="u-role" error={errors.role_id?.message}>
            <Controller
              control={form.control}
              name="role_id"
              render={({ field }) => (
                <SelectField id="u-role" value={field.value} onChange={(v) => field.onChange(Number(v))} options={roles.map((r) => ({ value: String(r.id), label: r.name }))} invalid={!!errors.role_id} />
              )}
            />
          </Field>
          <Field label={t('common.phone')} htmlFor="u-phone" optional>
            <Input id="u-phone" {...form.register('phone')} />
          </Field>
          {!user && (
            <Field label={t('user.initialPassword')} htmlFor="u-pass" error={errors.password?.message}>
              <Input id="u-pass" type="text" className="font-mono" autoComplete="new-password" {...form.register('password')} />
            </Field>
          )}
          {user && (
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <Controller control={form.control} name="is_active" render={({ field }) => <Switch checked={field.value} onCheckedChange={field.onChange} />} />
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
