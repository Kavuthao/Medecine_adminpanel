import { useQueryClient } from '@tanstack/react-query'
import { Bell, KeyRound, LogOut, Menu, Moon, Sun, UserRound } from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { post } from '@/api/client'
import { useAlerts, useMe, usePrescriptions, useSettings } from '@/api/hooks'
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
import { allowedTabs, itemForPath, itemTarget, NAV, tabForPath } from './nav'

function BrandMark({ name }: { name: string }) {
  return (
    <div className="flex h-14 items-center gap-2.5 px-5">
      <svg viewBox="0 0 24 24" className="size-6 shrink-0" aria-hidden>
        <rect x="2" y="2" width="20" height="20" rx="6" fill="var(--sidebar-accent)" />
        <path
          d="M12 7v10M7 12h10"
          stroke="var(--sidebar)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </svg>
      <span className="text-sidebar-foreground truncate text-[15px] font-medium">{name}</span>
    </div>
  )
}

function QueueCount() {
  const { t } = useTranslation()
  const { data } = usePrescriptions({ status: 'pending' })
  const n = data?.length ?? 0
  if (!n) return null
  return (
    <span
      className="bg-sidebar-accent text-sidebar tabular ml-auto grid h-5 min-w-5 place-items-center rounded-md px-1.5 font-mono text-[11px] font-medium"
      aria-label={t('nav.queueCount', { count: n })}
    >
      {n}
    </span>
  )
}

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  useAuth((s) => s.permissions)
  const { data: settings } = useSettings()
  const { pathname } = useLocation()
  const current = itemForPath(pathname)

  return (
    <div className="bg-sidebar text-sidebar-foreground flex h-full flex-col">
      <BrandMark name={settings?.clinic_name ?? t('app.name')} />
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label={t('app.name')}>
        {NAV.map((section, si) => {
          const items = section.items
            .map((i) => ({ item: i, to: itemTarget(i, can) }))
            .filter((x) => x.to)
          if (!items.length) return null
          return (
            <div key={section.labelKey} className={cn(si > 0 && 'mt-6', si === 0 && 'mt-2')}>
              {si > 0 && (
                <div className="text-sidebar-muted mb-2 px-2 text-xs">{t(section.labelKey)}</div>
              )}
              <ul className="flex flex-col gap-0.5">
                {items.map(({ item, to }) => {
                  const active = current === item
                  return (
                    <li key={item.labelKey}>
                      <Link
                        to={to!}
                        onClick={onNavigate}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'text-sidebar-muted hover:text-sidebar-foreground focus-visible:outline-sidebar-accent flex h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm transition-colors hover:bg-white/[0.05] focus-visible:outline-2',
                          active &&
                            'text-sidebar-foreground bg-white/[0.08] font-medium shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]',
                        )}
                      >
                        <item.icon
                          className={cn(
                            'size-4 shrink-0',
                            active ? 'text-sidebar-accent' : 'text-sidebar-muted',
                          )}
                          strokeWidth={1.5}
                          aria-hidden
                        />
                        <span className="truncate">{t(item.labelKey)}</span>
                        {item.badge === 'queue' && <QueueCount />}
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>
    </div>
  )
}

/** Tab row for grouped pages (Stock, Drugs, Users & roles, Settings). */
function SectionTabs() {
  const { t } = useTranslation()
  const can = useAuth((s) => s.can)
  const { pathname } = useLocation()
  const item = itemForPath(pathname)
  if (!item?.tabs) return null
  const tabs = allowedTabs(item, can)
  const action = item.action && can(item.action.permission) ? item.action : null
  if (tabs.length < 2 && !action) return null
  const activeTab = tabForPath(item, pathname)
  const onAction = action && pathname.startsWith(action.to)

  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b">
      <nav aria-label={t(item.labelKey)} className="-mb-px flex gap-6 overflow-x-auto">
        {tabs.length > 1 &&
          tabs.map((tab) => {
            const active = !onAction && activeTab === tab
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'text-text-secondary hover:text-foreground h-10 shrink-0 border-b-2 border-transparent pt-2 text-sm whitespace-nowrap transition-colors',
                  active && 'border-primary text-foreground font-medium',
                )}
              >
                {t(tab.labelKey)}
              </Link>
            )
          })}
      </nav>
      {action && (
        <Button asChild size="sm" variant={onAction ? 'secondary' : 'default'} className="mb-2">
          <Link to={action.to}>
            <action.icon strokeWidth={1.5} /> {t(action.labelKey)}
          </Link>
        </Button>
      )}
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
    <Button asChild variant="ghost" size="sm" className="text-text-secondary gap-1.5">
      <Link to="/stock/alerts" aria-label={`${t('nav.alerts')}: ${count}`}>
        <Bell className="size-4" strokeWidth={1.5} aria-hidden />
        {count > 0 && <span className="tabular text-warning font-mono text-xs">{count}</span>}
      </Link>
    </Button>
  )
}

function LangSwitch() {
  const { lang, setLang } = useUi()
  const { t } = useTranslation()
  return (
    <div
      role="group"
      aria-label={t('common.language')}
      className="bg-secondary flex h-8 items-center rounded-lg p-0.5 text-xs"
    >
      {(['lo', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => setLang(l)}
          aria-pressed={lang === l}
          className={cn(
            'text-text-secondary h-7 rounded-md px-2.5 transition-colors',
            lang === l &&
              'bg-card text-foreground dark:bg-background shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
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
    <div className="bg-background min-h-dvh">
      <aside className="bg-sidebar fixed inset-y-0 left-0 hidden w-[248px] lg:block">
        <SidebarNav />
      </aside>
      <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
        <SheetContent side="left" className="bg-sidebar w-[264px] p-0">
          <SheetTitle className="sr-only">{t('app.name')}</SheetTitle>
          <SidebarNav onNavigate={() => setSidebarOpen(false)} />
        </SheetContent>
      </Sheet>

      <div className="lg:pl-[248px]">
        <header className="bg-background/90 sticky top-0 z-30 flex h-14 items-center gap-2 border-b px-4 backdrop-blur-sm lg:px-8">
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
            {theme === 'dark' ? (
              <Sun className="size-4" strokeWidth={1.5} />
            ) : (
              <Moon className="size-4" strokeWidth={1.5} />
            )}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="hover:bg-secondary ml-1 flex h-9 items-center gap-2 rounded-lg px-2 text-left transition-colors"
              >
                <span className="bg-secondary text-text-secondary ring-border grid size-7 place-items-center rounded-full text-xs font-medium ring-1">
                  {user?.full_name.replace(/^ດຣ\.\s*/, '').slice(0, 1)}
                </span>
                <span className="hidden flex-col leading-tight sm:flex">
                  <span className="max-w-[160px] truncate text-sm">{user?.full_name}</span>
                  <span className="text-muted-foreground text-xs">{role_name}</span>
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="text-sm">{user?.full_name}</div>
                <div className="text-muted-foreground font-mono text-xs">@{user?.username}</div>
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
          <SectionTabs />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
