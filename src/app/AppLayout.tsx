import { useQueryClient } from '@tanstack/react-query'
import { Bell, KeyRound, LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { post } from '@/api/client'
import { useAlerts, useMe, useSettings } from '@/api/hooks'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { useIdleLogout } from '@/hooks/useIdleLogout'
import { cn } from '@/lib/utils'
import { useAuth } from '@/stores/auth'
import { useUi } from '@/stores/ui'
import { NAV } from './nav'

function BrandMark({ name }: { name: string }) {
  return (
    <div className="flex h-14 items-center gap-2.5 px-4">
      <svg viewBox="0 0 24 24" className="size-6 shrink-0 text-primary" aria-hidden>
        <rect x="2" y="2" width="20" height="20" rx="6" fill="currentColor" />
        <path d="M12 7v10M7 12h10" stroke="white" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="truncate text-[15px] font-medium">{name}</span>
    </div>
  )
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  useAuth((s) => s.permissions)
  const { data: settings } = useSettings()

  return (
    <div className="flex h-full flex-col">
      <BrandMark name={settings?.clinic_name ?? t('app.name')} />
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label={t('app.name')}>
        {NAV.map((section) => {
          const items = section.items.filter((i) => can(i.permission))
          if (!items.length) return null
          return (
            <div key={section.labelKey} className="mt-5 first:mt-2">
              <div className="mb-1.5 px-2 text-xs text-muted-foreground">{t(section.labelKey)}</div>
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => (
                  <li key={item.to}>
                    <NavLink
                      to={item.to}
                      end={item.to === '/' || item.to === '/drugs' || item.to === '/settings'}
                      onClick={onNavigate}
                      className={({ isActive }) =>
                        cn(
                          'flex h-9 items-center gap-2.5 rounded-lg px-2 text-sm text-text-secondary transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.05]',
                          isActive &&
                            'bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.06)] ring-1 ring-border dark:bg-secondary dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <item.icon
                            className={cn('size-4 shrink-0', isActive ? 'text-primary' : 'text-muted-foreground')}
                            strokeWidth={1.5}
                            aria-hidden
                          />
                          <span className="truncate">{t(item.labelKey)}</span>
                        </>
                      )}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>
    </div>
  )
}

function AlertsBell() {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  const allowed = can('stock.read')
  const { data } = useAlerts(allowed)
  if (!allowed) return null
  const count = data ? data.near.length + data.expired.length + data.low.length : 0
  return (
    <Button asChild variant="ghost" size="sm" className="gap-1.5 text-text-secondary">
      <Link to="/stock/alerts" aria-label={`${t('nav.alerts')}: ${count}`}>
        <Bell className="size-4" strokeWidth={1.5} aria-hidden />
        {count > 0 && <span className="font-mono text-xs tabular text-warning">{count}</span>}
      </Link>
    </Button>
  )
}

function LangSwitch() {
  const { lang, setLang } = useUi()
  const { t } = useTranslation()
  return (
    <div role="group" aria-label={t('common.language')} className="flex h-8 items-center rounded-lg bg-secondary p-0.5 text-xs">
      {(['lo', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={cn(
            'h-7 rounded-md px-2.5 text-text-secondary transition-colors',
            lang === l && 'bg-card text-foreground shadow-[0_1px_2px_rgba(0,0,0,0.08)] dark:bg-background',
          )}
        >
          {l === 'lo' ? 'ລາວ' : 'EN'}
        </button>
      ))}
    </div>
  )
}

export function AppLayout() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const qc = useQueryClient()
  const { user, role_name, logout, login } = useAuth()
  // keep permissions/profile fresh (e.g. after an admin edits a role)
  const { data: me } = useMe(true)
  useEffect(() => {
    if (!me) return
    const cur = useAuth.getState()
    const same =
      JSON.stringify(cur.user) === JSON.stringify(me.user) &&
      cur.permissions.join() === me.permissions.join() &&
      cur.role_name === me.role_name
    if (!same) login({ ...me, token: cur.token ?? me.token })
  }, [me, login])
  const { theme, setTheme, sidebarOpen, setSidebarOpen } = useUi()

  const doLogout = useCallback(
    async (reason?: string) => {
      try {
        await post('/auth/logout')
      } catch {
        // token may already be invalid
      }
      logout()
      qc.clear()
      navigate('/login', { replace: true })
      if (reason) toast.info(reason)
    },
    [logout, navigate, qc],
  )

  const onIdle = useCallback(() => doLogout(t('auth.idleLogout')), [doLogout, t])
  useIdleLogout(onIdle)

  useEffect(() => setSidebarOpen(false), [location.pathname, setSidebarOpen])

  return (
    <div className="min-h-dvh bg-background">
      <aside className="fixed inset-y-0 left-0 hidden w-[248px] border-r bg-sidebar lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="w-[264px] bg-sidebar p-0">
          <SheetTitle className="sr-only">{t('app.name')}</SheetTitle>
          <SidebarNav onNavigate={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[248px]">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur-sm lg:px-8">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setSidebarOpen(true)}
            aria-label="Menu"
          >
            <Menu className="size-4" strokeWidth={1.5} />
          </Button>
          <div className="flex-1" />
          <AlertsBell />
          <LangSwitch />
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`${t('common.theme')}: ${theme === 'dark' ? t('common.dark') : t('common.light')}`}
            className="text-text-secondary"
          >
            {theme === 'dark' ? <Sun className="size-4" strokeWidth={1.5} /> : <Moon className="size-4" strokeWidth={1.5} />}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="ml-1 flex h-9 items-center gap-2 rounded-lg px-2 text-left transition-colors hover:bg-secondary"
              >
                <span className="grid size-7 place-items-center rounded-full bg-secondary text-xs font-medium text-text-secondary ring-1 ring-border">
                  {user?.full_name.replace(/^ດຣ\.\s*/, '').slice(0, 1)}
                </span>
                <span className="hidden flex-col leading-tight sm:flex">
                  <span className="max-w-[160px] truncate text-sm">{user?.full_name}</span>
                  <span className="text-xs text-muted-foreground">{role_name}</span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="text-sm">{user?.full_name}</div>
                <div className="font-mono text-xs text-muted-foreground">@{user?.username}</div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link to="/profile">
                  <UserRound strokeWidth={1.5} /> {t('nav.profile')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/change-password">
                  <KeyRound strokeWidth={1.5} /> {t('nav.changePassword')}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => doLogout()}>
                <LogOut strokeWidth={1.5} /> {t('nav.logout')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <main className="mx-auto max-w-[1520px] px-4 py-6 lg:px-8 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
