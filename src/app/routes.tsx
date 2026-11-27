import type { RouteObject } from 'react-router'
import type { Permission } from '@/schemas'
import { AppLayout } from './AppLayout'
import { HomeGate, RequireAuth, RequirePermission } from './guards'
import LoginPage from '@/features/auth/LoginPage'
import NotFound from './NotFound'

type Page = { path: string; perm: Permission | Permission[] | null; load: () => Promise<{ default: React.ComponentType }> }

const pages: Page[] = [
  { path: 'prescriptions', perm: 'prescriptions.read', load: () => import('@/features/prescriptions/PrescriptionsPage') },
  { path: 'prescriptions/new', perm: 'prescriptions.write', load: () => import('@/features/prescriptions/NewPrescriptionPage') },
  { path: 'prescriptions/:id', perm: ['prescriptions.read', 'dispense'], load: () => import('@/features/prescriptions/PrescriptionDetailPage') },
  { path: 'dispense', perm: 'dispense', load: () => import('@/features/dispense/DispenseQueuePage') },
  { path: 'dispense/:id', perm: 'dispense', load: () => import('@/features/dispense/DispensePage') },
  { path: 'patients', perm: 'patients.manage', load: () => import('@/features/patients/PatientsPage') },
  { path: 'stock/receive', perm: 'stock.receive', load: () => import('@/features/stock/ReceivePage') },
  { path: 'stock/lots', perm: 'stock.read', load: () => import('@/features/stock/LotsPage') },
  { path: 'stock/alerts', perm: 'stock.read', load: () => import('@/features/stock/AlertsPage') },
  { path: 'stock/reorder', perm: 'stock.read', load: () => import('@/features/stock/ReorderPage') },
  { path: 'stock/movements', perm: 'stock.read', load: () => import('@/features/stock/MovementsPage') },
  { path: 'reports', perm: 'reports.view', load: () => import('@/features/reports/ReportsPage') },
  { path: 'drugs', perm: ['drugs.read', 'drugs.manage'], load: () => import('@/features/drugs/DrugsPage') },
  { path: 'drugs/import', perm: 'drugs.manage', load: () => import('@/features/drugs/import/ImportPage') },
  { path: 'master/categories-units', perm: 'drugs.manage', load: () => import('@/features/master/CategoriesUnitsPage') },
  { path: 'suppliers', perm: 'drugs.manage', load: () => import('@/features/suppliers/SuppliersPage') },
  { path: 'users', perm: 'users.manage', load: () => import('@/features/users/UsersPage') },
  { path: 'roles', perm: 'users.manage', load: () => import('@/features/users/RolesPage') },
  { path: 'settings', perm: 'settings.manage', load: () => import('@/features/settings/ClinicSettingsPage') },
  { path: 'settings/activity', perm: 'logs.view', load: () => import('@/features/settings/ActivityLogPage') },
  { path: 'settings/backup', perm: 'backup.manage', load: () => import('@/features/settings/BackupPage') },
  { path: 'profile', perm: null, load: () => import('@/features/auth/ProfilePage') },
  { path: 'change-password', perm: null, load: () => import('@/features/auth/ChangePasswordPage') },
]

const guarded = (perm: Page['perm'], Component: React.ComponentType) =>
  perm ? (
    <RequirePermission permission={perm}>
      <Component />
    </RequirePermission>
  ) : (
    <Component />
  )

export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        lazy: async () => {
          const { default: Dashboard } = await import('@/features/dashboard/DashboardPage')
          return {
            element: (
              <HomeGate>
                <RequirePermission permission="dashboard.view">
                  <Dashboard />
                </RequirePermission>
              </HomeGate>
            ),
          }
        },
      },
      ...pages.map(
        (p): RouteObject => ({
          path: p.path,
          lazy: async () => {
            const { default: C } = await p.load()
            return { element: guarded(p.perm, C) }
          },
        }),
      ),
      { path: '*', element: <NotFound /> },
    ],
  },
]
