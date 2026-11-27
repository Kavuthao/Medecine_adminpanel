import {
  ArrowLeftRight,
  Bell,
  Building2,
  ChartLine,
  ClipboardList,
  DatabaseBackup,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  Layers,
  PackagePlus,
  Pill,
  ScanBarcode,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Truck,
  UserRound,
  UsersRound,
  type LucideIcon,
} from 'lucide-react'
import type { Permission } from '@/schemas'

export type NavItem = { to: string; labelKey: string; icon: LucideIcon; permission: Permission | Permission[] }
export type NavSection = { labelKey: string; items: NavItem[] }

export const NAV: NavSection[] = [
  {
    labelKey: 'nav.main',
    items: [
      { to: '/', labelKey: 'nav.dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
      { to: '/prescriptions', labelKey: 'nav.prescriptions', icon: ClipboardList, permission: 'prescriptions.read' },
      { to: '/dispense', labelKey: 'nav.dispense', icon: ScanBarcode, permission: 'dispense' },
      { to: '/patients', labelKey: 'nav.patients', icon: UserRound, permission: 'patients.manage' },
      { to: '/reports', labelKey: 'nav.reports', icon: ChartLine, permission: 'reports.view' },
    ],
  },
  {
    labelKey: 'nav.stock',
    items: [
      { to: '/stock/receive', labelKey: 'nav.receive', icon: PackagePlus, permission: 'stock.receive' },
      { to: '/stock/alerts', labelKey: 'nav.alerts', icon: Bell, permission: 'stock.read' },
      { to: '/stock/lots', labelKey: 'nav.lots', icon: Layers, permission: 'stock.read' },
      { to: '/stock/reorder', labelKey: 'nav.reorder', icon: ShoppingCart, permission: 'stock.read' },
      { to: '/stock/movements', labelKey: 'nav.movements', icon: ArrowLeftRight, permission: 'stock.read' },
    ],
  },
  {
    labelKey: 'nav.data',
    items: [
      { to: '/drugs', labelKey: 'nav.drugs', icon: Pill, permission: ['drugs.read', 'drugs.manage'] },
      { to: '/master/categories-units', labelKey: 'nav.categoriesUnits', icon: Tags, permission: 'drugs.manage' },
      { to: '/suppliers', labelKey: 'nav.suppliers', icon: Truck, permission: 'drugs.manage' },
      { to: '/drugs/import', labelKey: 'nav.import', icon: FileSpreadsheet, permission: 'drugs.manage' },
    ],
  },
  {
    labelKey: 'nav.admin',
    items: [
      { to: '/users', labelKey: 'nav.users', icon: UsersRound, permission: 'users.manage' },
      { to: '/roles', labelKey: 'nav.roles', icon: ShieldCheck, permission: 'users.manage' },
      { to: '/settings', labelKey: 'nav.settings', icon: Building2, permission: 'settings.manage' },
      { to: '/settings/activity', labelKey: 'nav.activity', icon: History, permission: 'logs.view' },
      { to: '/settings/backup', labelKey: 'nav.backup', icon: DatabaseBackup, permission: 'backup.manage' },
    ],
  },
]

/** First page a user may open, used after login and when "/" is not allowed. */
export function homeFor(can: (p: Permission | Permission[]) => boolean): string {
  for (const s of NAV) for (const i of s.items) if (can(i.permission)) return i.to
  return '/profile'
}
