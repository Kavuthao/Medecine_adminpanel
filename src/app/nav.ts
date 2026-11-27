import {
  Boxes,
  ChartLine,
  ClipboardList,
  LayoutDashboard,
  PackagePlus,
  Pill,
  ScanBarcode,
  Settings2,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/schemas'

type Can = (p: Permission | Permission[]) => boolean

/** A page inside a grouped nav item, shown as a tab above the page. */
export type NavTab = { to: string; labelKey: string; permission: Permission | Permission[] }
/** A secondary action shown on the right of a group's tab row (e.g. "Receive stock"). */
export type NavAction = { to: string; labelKey: string; icon: LucideIcon; permission: Permission }

export type NavItem = {
  labelKey: string
  icon: LucideIcon
  /** Single-page item. Grouped items use the first tab the user may open instead. */
  to?: string
  permission?: Permission | Permission[]
  tabs?: NavTab[]
  action?: NavAction
  /** Extra path prefixes that count as "inside" this item (pages reached from it). */
  also?: string[]
  badge?: 'queue'
}
export type NavSection = { labelKey: string; items: NavItem[] }

export const NAV: NavSection[] = [
  {
    labelKey: 'nav.main',
    items: [
      { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      {
        to: '/prescriptions',
        labelKey: 'nav.prescriptions',
        icon: ClipboardList,
        permission: 'prescriptions.read',
      },
      {
        to: '/dispense',
        labelKey: 'nav.dispense',
        icon: ScanBarcode,
        permission: 'dispense',
        badge: 'queue',
      },
      { to: '/patients', labelKey: 'nav.patients', icon: UserRound, permission: 'patients.manage' },
      {
        labelKey: 'nav.stock',
        icon: Boxes,
        tabs: [
          { to: '/stock/lots', labelKey: 'nav.lots', permission: 'stock.read' },
          { to: '/stock/alerts', labelKey: 'nav.alerts', permission: 'stock.read' },
          { to: '/stock/reorder', labelKey: 'nav.reorder', permission: 'stock.read' },
          { to: '/stock/movements', labelKey: 'nav.movements', permission: 'stock.read' },
        ],
        action: {
          to: '/stock/receive',
          labelKey: 'nav.receive',
          icon: PackagePlus,
          permission: 'stock.receive',
        },
      },
      {
        labelKey: 'nav.drugs',
        icon: Pill,
        tabs: [
          { to: '/drugs', labelKey: 'nav.drugList', permission: ['drugs.read', 'drugs.manage'] },
          {
            to: '/master/categories-units',
            labelKey: 'nav.categoriesUnits',
            permission: 'drugs.manage',
          },
          { to: '/suppliers', labelKey: 'nav.suppliers', permission: 'drugs.manage' },
        ],
        // Excel import lives as a button on the drug list page
      },
      { to: '/reports', labelKey: 'nav.reports', icon: ChartLine, permission: 'reports.view' },
    ],
  },
  {
    labelKey: 'nav.admin',
    items: [
      {
        labelKey: 'nav.usersRoles',
        icon: UsersRound,
        tabs: [
          { to: '/users', labelKey: 'nav.users', permission: 'users.manage' },
          { to: '/roles', labelKey: 'nav.rolesTab', permission: 'users.manage' },
        ],
      },
      {
        labelKey: 'nav.settingsGroup',
        icon: Settings2,
        tabs: [
          { to: '/settings', labelKey: 'nav.clinic', permission: 'settings.manage' },
          { to: '/settings/activity', labelKey: 'nav.activity', permission: 'logs.view' },
          { to: '/settings/backup', labelKey: 'nav.backup', permission: 'backup.manage' },
        ],
      },
    ],
  },
]

/** Tabs of a grouped item the current user may open. */
export const allowedTabs = (item: NavItem, can: Can) =>
  (item.tabs ?? []).filter((t) => can(t.permission))

/** Where a nav item links to for this user, or null when they may open none of it. */
export function itemTarget(item: NavItem, can: Can): string | null {
  if (item.tabs) {
    const first = allowedTabs(item, can)[0]
    if (first) return first.to
    return item.action && can(item.action.permission) ? item.action.to : null
  }
  return item.to && (!item.permission || can(item.permission)) ? item.to : null
}

const under = (path: string, prefix: string) =>
  prefix === '/' ? path === '/' : path === prefix || path.startsWith(prefix + '/')

/** Every path prefix that belongs to an item. */
function prefixes(item: NavItem): string[] {
  return [
    ...(item.to ? [item.to] : []),
    ...(item.tabs ?? []).map((t) => t.to),
    ...(item.action ? [item.action.to] : []),
    ...(item.also ?? []),
  ]
}

/** The nav item the given path belongs to (longest matching prefix wins). */
export function itemForPath(path: string): NavItem | null {
  let best: { item: NavItem; len: number } | null = null
  for (const s of NAV)
    for (const item of s.items)
      for (const p of prefixes(item))
        if (under(path, p) && (!best || p.length > best.len)) best = { item, len: p.length }
  return best?.item ?? null
}

/** The tab the given path belongs to, inside its item. */
export function tabForPath(item: NavItem, path: string): NavTab | null {
  let best: NavTab | null = null
  for (const t of item.tabs ?? [])
    if (under(path, t.to) && (!best || t.to.length > best.to.length)) best = t
  return best
}

/** First page a user may open, used after login and when "/" is not allowed. */
export function homeFor(can: Can): string {
  for (const s of NAV)
    for (const i of s.items) {
      const to = itemTarget(i, can)
      if (to) return to
    }
  return '/profile'
}
