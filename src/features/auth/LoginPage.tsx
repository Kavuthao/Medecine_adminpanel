import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { apiError } from '@/api/client'
import { loginRequest } from '@/api/hooks'
import { homeFor } from '@/app/nav'
import { Field } from '@/components/Field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { DrugLabel } from '@/features/labels/DrugLabel'
import { LoginInputSchema, type LoginInput } from '@/schemas'
import { useAuth } from '@/stores/auth'
import { useUi } from '@/stores/ui'

const DEMO = [
  { username: 'admin', role: 'Admin' },
  { username: 'doctor', role: 'ແພດ' },
  { username: 'pharma', role: 'ພະນັກງານຂາຍຢາ' },
]

export default function LoginPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const { token, login } = useAuth()
  const { lang, setLang } = useUi()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<LoginInput>({
    resolver: zodResolver(LoginInputSchema),
    defaultValues: { username: '', password: '' },
  })

  if (token) return <Navigate to="/" replace />

  const onSubmit = form.handleSubmit(async (values) => {
    setError(null)
    try {
      const res = await loginRequest(values)
      login(res)
      const from = (location.state as { from?: string } | null)?.from
      const can = useAuth.getState().can
      navigate(from && from !== '/login' ? from : homeFor(can), { replace: true })
    } catch (e) {
      const err = apiError(e)
      setError(err.code === 'inactive' ? t('auth.inactive') : t('auth.badCredentials'))
    }
  })

  const fill = (username: string) => {
    form.setValue('username', username)
    form.setValue('password', `${username}123`)
    setError(null)
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <svg viewBox="0 0 24 24" className="size-6 text-primary" aria-hidden>
              <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" />
              <path d="M12 7v10M7 12h10" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span className="text-[15px] font-medium">{t('app.name')}</span>
          </div>
          <button
            type="button"
            onClick={() => setLang(lang === 'lo' ? 'en' : 'lo')}
            className="rounded-md px-2 py-1 text-sm text-text-secondary transition-colors hover:text-foreground"
          >
            {lang === 'lo' ? 'English' : 'ພາສາລາວ'}
          </button>
        </div>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="text-[28px] leading-tight font-medium">{t('auth.title')}</h1>
          <p className="mt-2 text-sm text-text-secondary">{t('auth.subtitle')}</p>

          <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
            <Field label={t('auth.username')} htmlFor="username" error={form.formState.errors.username?.message}>
              <Input id="username" autoComplete="username" autoFocus className="h-10" {...form.register('username')} />
            </Field>
            <Field label={t('auth.password')} htmlFor="password" error={form.formState.errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="h-10"
                {...form.register('password')}
              />
            </Field>
            {error && (
              <p role="alert" className="rounded-lg bg-negative/8 px-3 py-2 text-sm text-negative">
                {error}
              </p>
            )}
            <Button type="submit" className="mt-2 h-10" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting && <LoaderCircle className="animate-spin" />}
              {t('auth.submit')}
            </Button>
          </form>

          <div className="mt-10">
            <p className="mb-2 text-xs text-muted-foreground">{t('auth.demo')}</p>
            <div className="flex flex-col divide-y rounded-xl border">
              {DEMO.map((d) => (
                <button
                  key={d.username}
                  type="button"
                  onClick={() => fill(d.username)}
                  className="flex h-10 items-center justify-between px-3 text-sm transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-secondary"
                >
                  <span className="text-text-secondary">{d.role}</span>
                  <span className="font-mono text-xs text-muted-foreground">
                    {d.username} / {d.username}123
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="relative hidden overflow-hidden border-l bg-sidebar lg:flex lg:items-center lg:justify-center">
        <div className="relative flex flex-col items-center gap-6">
          <div className="-rotate-2">
            <DrugLabel
              scale={1.45}
              lang={lang}
              clinic={{ clinic_name: 'ຄລີນິກ ສຸຂະພາບດີ', phone: '021 412 588', address: 'ນະຄອນຫຼວງວຽງຈັນ', logo_url: '' }}
              patientName="ສົມຊາຍ ພົມມະຈັນ"
              drugName="Amoxil 500"
              genericName="Amoxicillin"
              strength="500mg"
              unitName="ເມັດ"
              dose={{ dose_qty: 1, times_per_day: 3, days: 7, meal_timing: 'after' }}
              qty={21}
              lotNo="F2607014"
              expiry="2027-07-31"
              date={new Date().toISOString()}
            />
          </div>
          <p className="max-w-xs text-center text-sm text-muted-foreground">{t('auth.labelCaption')}</p>
        </div>
      </div>
    </div>
  )
}
