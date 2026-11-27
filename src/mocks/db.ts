import { z } from 'zod'
import {
  ActivityLogSchema,
  CategorySchema,
  ClinicSettingsSchema,
  DrugLotSchema,
  DrugSchema,
  PatientSchema,
  PrescriptionItemSchema,
  PrescriptionSchema,
  PurchaseSchema,
  RoleSchema,
  StockMovementSchema,
  SupplierSchema,
  UnitSchema,
  UserRowSchema,
} from '@/schemas'
import { nextIdIn } from './ids'
import { buildSeed } from './seed'

export const STORAGE_KEY = 'clinic-db-v1'

export const DbStateSchema = z.object({
  roles: z.array(RoleSchema),
  users: z.array(UserRowSchema),
  clinic_settings: ClinicSettingsSchema,
  categories: z.array(CategorySchema),
  units: z.array(UnitSchema),
  drugs: z.array(DrugSchema),
  suppliers: z.array(SupplierSchema),
  purchases: z.array(PurchaseSchema),
  drug_lots: z.array(DrugLotSchema),
  patients: z.array(PatientSchema),
  prescriptions: z.array(PrescriptionSchema),
  prescription_items: z.array(PrescriptionItemSchema),
  stock_movements: z.array(StockMovementSchema),
  activity_logs: z.array(ActivityLogSchema),
})
export type DbState = z.infer<typeof DbStateSchema>
export type TableName = Exclude<keyof DbState, 'clinic_settings'>

let state: DbState | null = null

function hasStorage() {
  try {
    return typeof localStorage !== 'undefined'
  } catch {
    return false
  }
}

function persist() {
  if (!state || !hasStorage()) return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // quota or privacy mode: keep working in memory
  }
}

function loadFromStorage(): DbState | null {
  if (!hasStorage()) return null
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = DbStateSchema.safeParse(JSON.parse(raw))
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

export const db = {
  get(): DbState {
    if (!state) {
      state = loadFromStorage() ?? buildSeed()
      persist()
    }
    return state
  },
  /** Runs `fn` on a copy and commits it only if `fn` does not throw (all-or-nothing). */
  mutate<T>(fn: (s: DbState) => T): T {
    const base = db.get()
    const draft = structuredClone(base)
    const result = fn(draft)
    // importDb() inside fn replaces the state wholesale; keep that instead of the draft
    if (state === base) state = draft
    persist()
    return result
  },
  nextId(table: TableName): number {
    return nextIdIn(db.get(), table)
  },
}

/** Replace state. With `fromStorage`, re-read localStorage (falls back to seed). */
export function resetDb(next?: DbState, opts: { fromStorage?: boolean } = {}) {
  state = next ?? (opts.fromStorage ? loadFromStorage() : null) ?? buildSeed()
  persist()
}

export function exportDb(): DbState {
  return structuredClone(db.get())
}

export function importDb(payload: unknown) {
  const parsed = DbStateSchema.parse(payload)
  state = parsed
  persist()
}
