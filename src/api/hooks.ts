import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'
import i18n from '@/i18n'
import type {
  Category,
  ClinicSettings,
  Patient,
  PatientInput,
  PrescriptionInput,
  ProfileInput,
  PurchaseInput,
  Role,
  RoleInput,
  SettingsInput,
  StockAdjustInput,
  Supplier,
  SupplierInput,
  Unit,
  UserCreateInput,
  UserUpdateInput,
  DrugInput,
  ChangePasswordInput,
} from '@/schemas'
import { apiError, del, get, post, put } from './client'
import type {
  ActivityLogRow,
  AlertsResponse,
  AuthResponse,
  DashboardResponse,
  DeadStockRow,
  DrugRow,
  ImportResponse,
  ImportRow,
  LossResponse,
  LotRow,
  MovementRow,
  PrescriptionDetail,
  PrescriptionRow,
  ProfitRow,
  PurchaseCostsResponse,
  PurchaseRow,
  ReorderRow,
  ScanResponse,
  TopSellerRow,
  UserRow,
} from './types'

type Params = Record<string, string | number | undefined | null>

const clean = (p?: Params) =>
  p ? Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '')) : undefined

/** Mutation that invalidates the given key roots and toasts success / error. */
function useAction<TVars, TData>(
  fn: (v: TVars) => Promise<TData>,
  invalidate: string[],
  opts: { success?: string | false; silentError?: boolean } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      for (const k of invalidate) qc.invalidateQueries({ queryKey: [k] })
      if (opts.success !== false) toast.success(i18n.t(opts.success ?? 'common.saved'))
    },
    onError: (e) => {
      if (!opts.silentError) toast.error(apiError(e).message)
    },
  })
}

const q = <T>(key: QueryKey, fn: () => Promise<T>, enabled = true) =>
  // eslint-disable-next-line react-hooks/rules-of-hooks
  useQuery({ queryKey: key, queryFn: fn, enabled })

// Auth ---------------------------------------------------------------------
export const loginRequest = (body: { username: string; password: string }) =>
  post<AuthResponse>('/auth/login', body)
export const useMe = (enabled: boolean) => q(['me'], () => get<AuthResponse>('/auth/me'), enabled)
export const useChangePassword = () =>
  useAction((v: ChangePasswordInput) => post('/auth/change-password', v), [], {
    success: 'auth.passwordChanged',
    silentError: true,
  })
export const useUpdateProfile = () =>
  useAction((v: ProfileInput) => put<AuthResponse>('/auth/profile', v), ['me', 'users'])

// Master data ---------------------------------------------------------------
export const useDrugs = (p?: Params) => q(['drugs', p], () => get<DrugRow[]>('/drugs', clean(p)))
export const useCreateDrug = () =>
  useAction((v: DrugInput) => post<DrugRow>('/drugs', v), ['drugs'], { silentError: true })
export const useUpdateDrug = () =>
  useAction(({ id, ...v }: DrugInput & { id: number }) => put<DrugRow>(`/drugs/${id}`, v), ['drugs'], {
    silentError: true,
  })
export const useDeactivateDrug = () => useAction((id: number) => del(`/drugs/${id}`), ['drugs'])
export const useImportDrugs = () =>
  useAction(
    (v: { rows: ImportRow[]; supplier_id: number | null }) => post<ImportResponse>('/import/drugs', v),
    ['drugs', 'lots', 'alerts', 'purchases'],
    { success: 'import.done' },
  )

function simpleResource<T extends { id: number }, I>(name: string) {
  return {
    useList: (p?: Params) => q([name, p], () => get<T[]>(`/${name}`, clean(p))),
    useCreate: () => useAction((v: I) => post<T>(`/${name}`, v), [name]),
    useUpdate: () => useAction(({ id, ...v }: I & { id: number }) => put<T>(`/${name}/${id}`, v), [name]),
    useDelete: () => useAction((id: number) => del(`/${name}/${id}`), [name], { success: 'common.deleted' }),
  }
}
export const categories = simpleResource<Category, { name: string }>('categories')
export const units = simpleResource<Unit, { name: string }>('units')
export const suppliers = simpleResource<Supplier, SupplierInput>('suppliers')
export const patients = simpleResource<Patient, PatientInput>('patients')

// Users & roles --------------------------------------------------------------
export const useUsers = () => q(['users'], () => get<UserRow[]>('/users'))
export const useCreateUser = () =>
  useAction((v: UserCreateInput) => post<UserRow>('/users', v), ['users'], { silentError: true })
export const useUpdateUser = () =>
  useAction(({ id, ...v }: UserUpdateInput & { id: number }) => put<UserRow>(`/users/${id}`, v), ['users'], {
    silentError: true,
  })
export const useResetPassword = () =>
  useAction((id: number) => post<{ temp_password: string }>(`/users/${id}/reset-password`), [], {
    success: false,
  })
export const useRoles = () => q(['roles'], () => get<Role[]>('/roles'))
export const useCreateRole = () => useAction((v: RoleInput) => post<Role>('/roles', v), ['roles'])
export const useUpdateRole = () =>
  useAction(({ id, ...v }: RoleInput & { id: number }) => put<Role>(`/roles/${id}`, v), ['roles', 'me'])
export const useDeleteRole = () =>
  useAction((id: number) => del(`/roles/${id}`), ['roles'], { success: 'common.deleted' })

// Settings & admin -----------------------------------------------------------
export const useSettings = () => q(['settings'], () => get<ClinicSettings>('/settings'))
export const useUpdateSettings = () =>
  useAction((v: SettingsInput) => put<ClinicSettings>('/settings', v), ['settings', 'alerts', 'lots', 'dashboard'])
export const useActivityLogs = (p?: Params) =>
  q(['activity', p], () => get<ActivityLogRow[]>('/activity-logs', clean(p)))
export const fetchBackup = () => get<unknown>('/backup')
export const useRestore = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (payload: unknown) => post('/restore', payload),
    onSuccess: () => {
      qc.invalidateQueries()
      toast.success(i18n.t('backup.restored'))
    },
  })
}

// Prescriptions ---------------------------------------------------------------
export const usePrescriptions = (p?: Params) =>
  q(['prescriptions', p], () => get<PrescriptionRow[]>('/prescriptions', clean(p)))
export const usePrescription = (id: number) =>
  q(['prescriptions', 'detail', id], () => get<PrescriptionDetail>(`/prescriptions/${id}`), id > 0)
export const useCreatePrescription = () =>
  useAction((v: PrescriptionInput) => post<PrescriptionRow>('/prescriptions', v), ['prescriptions', 'dashboard'], {
    success: 'rx.created',
  })
export const useCancelPrescription = () =>
  useAction((id: number) => post<PrescriptionDetail>(`/prescriptions/${id}/cancel`), ['prescriptions', 'dashboard'], {
    success: 'rx.cancelled',
  })

export function useScan(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (barcode: string) => post<ScanResponse>(`/prescriptions/${id}/scan`, { barcode }),
    onSuccess: (r) => qc.setQueryData(['prescriptions', 'detail', id], r.detail),
  })
}
export function useResetScan(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<PrescriptionDetail>(`/prescriptions/${id}/reset-scan`),
    onSuccess: (d) => qc.setQueryData(['prescriptions', 'detail', id], d),
  })
}
export function useDispense(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: () => post<PrescriptionDetail>(`/prescriptions/${id}/dispense`),
    onSuccess: (d) => {
      qc.setQueryData(['prescriptions', 'detail', id], d)
      for (const k of ['prescriptions', 'lots', 'alerts', 'dashboard', 'drugs', 'movements', 'reports', 'reorder'])
        qc.invalidateQueries({ queryKey: [k] })
      toast.success(i18n.t('dispense.done'))
    },
  })
}

// Stock -------------------------------------------------------------------------
export const usePurchases = () => q(['purchases'], () => get<PurchaseRow[]>('/purchases'))
export const useReceivePurchase = () =>
  useAction(
    (v: PurchaseInput) => post<PurchaseRow>('/purchases', v),
    ['purchases', 'lots', 'alerts', 'drugs', 'dashboard', 'movements', 'reorder', 'reports'],
    { success: 'stock.received' },
  )
export const useLots = (p?: Params) => q(['lots', p], () => get<LotRow[]>('/lots', clean(p)))
export const useAdjustStock = () =>
  useAction(
    (v: StockAdjustInput) => post<MovementRow>('/stock/adjust', v),
    ['lots', 'alerts', 'drugs', 'dashboard', 'movements', 'reports', 'reorder'],
    { success: 'stock.adjusted', silentError: true },
  )
export const useMovements = (p?: Params) =>
  q(['movements', p], () => get<MovementRow[]>('/stock/movements', clean(p)))
export const useAlerts = (enabled = true) => q(['alerts'], () => get<AlertsResponse>('/stock/alerts'), enabled)
export const useReorder = (p: Params) => q(['reorder', p], () => get<ReorderRow[]>('/stock/reorder', clean(p)))

// Reports -------------------------------------------------------------------------
export const useDashboard = () => q(['dashboard'], () => get<DashboardResponse>('/dashboard'))
export const useProfit = (p?: Params) => q(['reports', 'profit', p], () => get<ProfitRow[]>('/reports/profit', clean(p)))
export const useTopSellers = (p?: Params) =>
  q(['reports', 'top', p], () => get<TopSellerRow[]>('/reports/top-sellers', clean(p)))
export const useDeadStock = (p?: Params) =>
  q(['reports', 'dead', p], () => get<DeadStockRow[]>('/reports/dead-stock', clean(p)))
export const useLoss = (p?: Params) => q(['reports', 'loss', p], () => get<LossResponse>('/reports/loss', clean(p)))
export const usePurchaseCosts = (drugId: number | null) =>
  q(
    ['reports', 'costs', drugId],
    () => get<PurchaseCostsResponse>('/reports/purchase-costs', { drug_id: drugId }),
    !!drugId,
  )
