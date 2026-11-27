import { z } from 'zod'
import { PERMISSIONS } from './permissions'

/** Error messages are i18n keys under `validation.*` */
const id = z.number().int().positive()
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.date')
const isoDateTime = z.string()
const money = z.number().nonnegative('validation.nonNegative')

export const MealTimingSchema = z.enum(['before', 'after', 'with', 'none'], 'validation.required')
export type MealTiming = z.infer<typeof MealTimingSchema>
export const PrescriptionStatusSchema = z.enum(['pending', 'dispensed', 'cancelled'])
export type PrescriptionStatus = z.infer<typeof PrescriptionStatusSchema>
export const MovementTypeSchema = z.enum(['in', 'out', 'adjust', 'expired', 'damaged'])
export type MovementType = z.infer<typeof MovementTypeSchema>
export const GenderSchema = z.enum(['M', 'F'])
export type Gender = z.infer<typeof GenderSchema>

export const RoleSchema = z.object({
  id,
  name: z.string().min(1, 'validation.required').max(50),
  permissions: z.array(z.enum(PERMISSIONS)),
})
export type Role = z.infer<typeof RoleSchema>

export const PublicUserSchema = z.object({
  id,
  role_id: id,
  username: z.string().min(3).max(50),
  full_name: z.string().min(1).max(100),
  phone: z.string().max(20),
  is_active: z.boolean(),
  created_at: isoDateTime,
})
export type PublicUser = z.infer<typeof PublicUserSchema>
export const UserRowSchema = PublicUserSchema.extend({ password_hash: z.string() })
export type UserRow = z.infer<typeof UserRowSchema>

export const ClinicSettingsSchema = z.object({
  id,
  clinic_name: z.string().min(1, 'validation.required').max(150),
  logo_url: z.string(),
  address: z.string().max(255),
  phone: z.string().max(20),
  expiry_alert_days: z.number().int().min(1, 'validation.min1').max(730),
})
export type ClinicSettings = z.infer<typeof ClinicSettingsSchema>

export const CategorySchema = z.object({ id, name: z.string().min(1, 'validation.required').max(100) })
export type Category = z.infer<typeof CategorySchema>
export const UnitSchema = z.object({ id, name: z.string().min(1, 'validation.required').max(50) })
export type Unit = z.infer<typeof UnitSchema>

export const DrugSchema = z.object({
  id,
  category_id: id,
  unit_id: id,
  barcode: z.string().min(1, 'validation.required').max(50),
  name: z.string().min(1, 'validation.required').max(150),
  generic_name: z.string().max(150),
  strength: z.string().max(50),
  sell_price: money,
  min_stock: z.number().int().nonnegative(),
  is_active: z.boolean(),
})
export type Drug = z.infer<typeof DrugSchema>

export const SupplierSchema = z.object({
  id,
  name: z.string().min(1, 'validation.required').max(150),
  phone: z.string().max(20),
  address: z.string().max(255),
})
export type Supplier = z.infer<typeof SupplierSchema>

export const PurchaseSchema = z.object({
  id,
  supplier_id: id,
  invoice_no: z.string().max(50),
  purchase_date: isoDate,
  total_cost: money,
  created_by: id,
})
export type Purchase = z.infer<typeof PurchaseSchema>

export const DrugLotSchema = z.object({
  id,
  drug_id: id,
  purchase_id: id,
  lot_no: z.string().max(50),
  expiry_date: isoDate,
  cost_price: money,
  qty_received: z.number().int().nonnegative(),
  qty_remaining: z.number().int().nonnegative(),
})
export type DrugLot = z.infer<typeof DrugLotSchema>

export const PatientSchema = z.object({
  id,
  full_name: z.string().min(1, 'validation.required').max(100),
  gender: GenderSchema,
  birth_year: z.number().int().min(1900).max(2100),
  phone: z.string().max(20),
})
export type Patient = z.infer<typeof PatientSchema>

export const PrescriptionSchema = z.object({
  id,
  prescription_no: z.string().max(30),
  patient_id: id,
  doctor_id: id,
  status: PrescriptionStatusSchema,
  created_at: isoDateTime,
  dispensed_by: id.nullable(),
  dispensed_at: isoDateTime.nullable(),
})
export type Prescription = z.infer<typeof PrescriptionSchema>

export const PrescriptionItemSchema = z.object({
  id,
  prescription_id: id,
  drug_id: id,
  dose_qty: z.number().positive(),
  times_per_day: z.number().int().positive(),
  days: z.number().int().positive(),
  meal_timing: MealTimingSchema,
  total_qty: z.number().int().positive(),
  note: z.string().max(255),
  lot_id: id.nullable(),
  sell_price: money,
  is_scanned: z.boolean(),
})
export type PrescriptionItem = z.infer<typeof PrescriptionItemSchema>

export const StockMovementSchema = z.object({
  id,
  lot_id: id,
  type: MovementTypeSchema,
  qty: z.number().int(),
  ref_id: id.nullable(),
  reason: z.string().max(255),
  created_by: id,
  created_at: isoDateTime,
})
export type StockMovement = z.infer<typeof StockMovementSchema>

export const ActivityLogSchema = z.object({
  id,
  user_id: id,
  action: z.string().max(50),
  table_name: z.string().max(50),
  record_id: z.number().int().nullable(),
  detail: z.record(z.string(), z.unknown()).nullable(),
  created_at: isoDateTime,
})
export type ActivityLog = z.infer<typeof ActivityLogSchema>
