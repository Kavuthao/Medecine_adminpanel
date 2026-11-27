import { ShieldX } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import type { Permission } from '@/schemas'
import { useAuth } from '@/stores/auth'
import { homeFor } from './nav'

export function RequireAuth({ children }: { children: ReactNode }) {
  const token = useAuth((s) => s.token)
  const location = useLocation()
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return children
}

export function RequirePermission({
  permission,
  children,
}: {
  permission: Permission | Permission[]
  children: ReactNode
}) {
  const can = useAuth((s) => s.can)
  useAuth((s) => s.permissions) // re-render when permissions change
  if (!can(permission)) return <Forbidden />
  return children
}

export function Forbidden() {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center" role="alert">
      <ShieldX className="size-8 text-muted-foreground" strokeWidth={1.5} aria-hidden />
      <h1 className="text-lg font-medium">{t('common.forbidden')}</h1>
      <p className="text-sm text-text-secondary">{t('common.forbiddenHint')}</p>
      <Button asChild variant="outline" size="sm" className="mt-2">
        <Link to={homeFor(can)}>{t('common.goHome')}</Link>
      </Button>
    </div>
  )
}

/** "/" redirects users without dashboard access to their first allowed page */
export function HomeGate({ children }: { children: ReactNode }) {
  const can = useAuth((s) => s.can)
  if (!can('dashboard.view')) return <Navigate to={homeFor(can)} replace />
  return children
}
