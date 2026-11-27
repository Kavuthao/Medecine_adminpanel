import type { ZodType } from 'zod'
import {
  CategoryInputSchema,
  DrugInputSchema,
  PatientInputSchema,
  SettingsInputSchema,
  SupplierInputSchema,
  UnitInputSchema,
  type Permission,
} from '@/schemas'
import type { DbState } from '../db'
import { nextIdIn } from '../ids'
import { logActivity, ServiceError } from '../services'
import { drugRow } from '../views'
import { q, route } from './route'

type SimpleTable = 'categories' | 'units' | 'suppliers' | 'patients'

function matches(row: object, term: string | null) {
  if (!term) return true
  const t = term.toLowerCase()
  return Object.values(row).some((v) => typeof v === 'string' && v.toLowerCase().includes(t))
}

function simpleCrud(
  table: SimpleTable,
  schema: ZodType<object>,
  read: Permission[] | null,
  write: Permission[],
  inUse: (s: DbState, id: number) => boolean,
) {
  const rows = (s: DbState) => s[table] as { id: number }[]
  return [
    route('get', `/${table}`, read, (ctx) => rows(ctx.s).filter((r) => matches(r, q(ctx, 'q')))),
    route('post', `/${table}`, write, (ctx) => {
      const input = ctx.parse(schema)
      const row = { id: nextIdIn(ctx.s, table), ...input }
      rows(ctx.s).push(row)
      logActivity(ctx.s, ctx.user.id, 'create', table, row.id, { after: row }, ctx.now)
      return row
    }),
    route('put', `/${table}/:id`, write, (ctx) => {
      const input = ctx.parse(schema)
      const row = rows(ctx.s).find((r) => r.id === Number(ctx.params.id))
      if (!row) throw new ServiceError(404, 'not_found', 'Not found')
      const before = { ...row }
      Object.assign(row, input)
      logActivity(ctx.s, ctx.user.id, 'update', table, row.id, { before, after: row }, ctx.now)
      return row
    }),
    route('delete', `/${table}/:id`, write, (ctx) => {
      const id = Number(ctx.params.id)
      if (inUse(ctx.s, id)) throw new ServiceError(409, 'in_use', 'Record is in use')
      const list = rows(ctx.s)
      const idx = list.findIndex((r) => r.id === id)
      if (idx < 0) throw new ServiceError(404, 'not_found', 'Not found')
      const [before] = list.splice(idx, 1)
      logActivity(ctx.s, ctx.user.id, 'delete', table, id, { before }, ctx.now)
      return { ok: true }
    }),
  ]
}

export const crudHandlers = [
  ...simpleCrud('categories', CategoryInputSchema, null, ['drugs.manage'], (s, id) =>
    s.drugs.some((d) => d.category_id === id),
  ),
  ...simpleCrud('units', UnitInputSchema, null, ['drugs.manage'], (s, id) =>
    s.drugs.some((d) => d.unit_id === id),
  ),
  ...simpleCrud(
    'suppliers',
    SupplierInputSchema,
    ['stock.receive', 'drugs.manage', 'reports.view', 'stock.read'],
    ['drugs.manage'],
    (s, id) => s.purchases.some((p) => p.supplier_id === id),
  ),
  ...simpleCrud(
    'patients',
    PatientInputSchema,
    ['patients.manage', 'prescriptions.read', 'dispense'],
    ['patients.manage'],
    (s, id) => s.prescriptions.some((p) => p.patient_id === id),
  ),

  // Drugs
  route('get', '/drugs', ['drugs.read', 'drugs.manage', 'prescriptions.write', 'stock.read'], (ctx) => {
    const term = q(ctx, 'q')
    const activeOnly = q(ctx, 'active') === '1'
    return ctx.s.drugs
      .filter((d) => (!activeOnly || d.is_active) && matches(d, term))
      .map((d) => drugRow(ctx.s, d.id, ctx.today))
  }),
  route('get', '/drugs/:id', ['drugs.read', 'drugs.manage', 'prescriptions.write', 'stock.read'], (ctx) => {
    const d = ctx.s.drugs.find((x) => x.id === Number(ctx.params.id))
    if (!d) throw new ServiceError(404, 'not_found', 'Drug not found')
    return drugRow(ctx.s, d.id, ctx.today)
  }),
  route('post', '/drugs', 'drugs.manage', (ctx) => {
    const input = ctx.parse(DrugInputSchema)
    if (ctx.s.drugs.some((d) => d.barcode === input.barcode))
      throw new ServiceError(409, 'duplicate_barcode', 'Barcode already exists', { field: 'barcode' })
    const drug = { id: nextIdIn(ctx.s, 'drugs'), ...input }
    ctx.s.drugs.push(drug)
    logActivity(ctx.s, ctx.user.id, 'create', 'drugs', drug.id, { after: drug }, ctx.now)
    return drugRow(ctx.s, drug.id, ctx.today)
  }),
  route('put', '/drugs/:id', 'drugs.manage', (ctx) => {
    const input = ctx.parse(DrugInputSchema)
    const drug = ctx.s.drugs.find((d) => d.id === Number(ctx.params.id))
    if (!drug) throw new ServiceError(404, 'not_found', 'Drug not found')
    if (ctx.s.drugs.some((d) => d.id !== drug.id && d.barcode === input.barcode))
      throw new ServiceError(409, 'duplicate_barcode', 'Barcode already exists', { field: 'barcode' })
    const before = { ...drug }
    Object.assign(drug, input)
    logActivity(ctx.s, ctx.user.id, 'update', 'drugs', drug.id, { before, after: drug }, ctx.now)
    return drugRow(ctx.s, drug.id, ctx.today)
  }),
  route('delete', '/drugs/:id', 'drugs.manage', (ctx) => {
    const drug = ctx.s.drugs.find((d) => d.id === Number(ctx.params.id))
    if (!drug) throw new ServiceError(404, 'not_found', 'Drug not found')
    drug.is_active = false
    logActivity(ctx.s, ctx.user.id, 'deactivate', 'drugs', drug.id, null, ctx.now)
    return drugRow(ctx.s, drug.id, ctx.today)
  }),

  // Settings: readable by everyone (labels need clinic info)
  route('get', '/settings', null, ({ s }) => s.clinic_settings),
  route('put', '/settings', 'settings.manage', (ctx) => {
    const input = ctx.parse(SettingsInputSchema)
    const before = { ...ctx.s.clinic_settings, logo_url: ctx.s.clinic_settings.logo_url ? '[image]' : '' }
    Object.assign(ctx.s.clinic_settings, input)
    const after = { ...ctx.s.clinic_settings, logo_url: input.logo_url ? '[image]' : '' }
    logActivity(ctx.s, ctx.user.id, 'update', 'clinic_settings', 1, { before, after }, ctx.now)
    return ctx.s.clinic_settings
  }),
]
