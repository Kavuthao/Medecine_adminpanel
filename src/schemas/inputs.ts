import { z } from 'zod'
import {
  CategorySchema,
  ClinicSettingsSchema,
  DrugSchema,
  GenderSchema,
  MealTimingSchema,
  PatientSchema,
  RoleSchema,
  SupplierSchema,
  UnitSchema,
} from './entities'

const fk = z.number('validation.required').int().positive('validation.required')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.date')

export const PrescriptionItemInputSchema = z.object({
  drug_id: fk,
  dose_qty: z.number('validation.required').positive('validation.positive').max(100),
  times_per_day: z.number('validation.required').int().min(1, 'validation.min1').max(24),
  days: z.number('validation.required').int().min(1, 'validation.min1').max(365),
  meal_timing: MealTimingSchema,
  note: z.string().max(255).optional().default(''),
})
export type PrescriptionItemInput = z.input<typeof PrescriptionItemInputSchema>

export const PrescriptionInputSchema = z.object({
  patient_id: fk,
  items: z.array(PrescriptionItemInputSchema).min(1, 'validation.atLeastOneItem'),
})
export type PrescriptionInput = z.input<typeof PrescriptionInputSchema>

export const PurchaseLotInputSchema = z.object({
  drug_id: fk,
  lot_no: z.string().min(1, 'validation.required').max(50),
  expiry_date: isoDate,
  cost_price: z.number('validation.required').nonnegative('validation.nonNegative'),
  qty_received: z.number('validation.required').int().min(1, 'validation.min1'),
})
export type PurchaseLotInput = z.infer<typeof PurchaseLotInputSchema>

export const PurchaseInputSchema = z.object({
  supplier_id: fk,
  invoice_no: z.string().min(1, 'validation.required').max(50),
  purchase_date: isoDate,
  lots: z.array(PurchaseLotInputSchema).min(1, 'validation.atLeastOneItem'),
})
export type PurchaseInput = z.infer<typeof PurchaseInputSchema>

export const StockAdjustInputSchema = z.object({
  lot_id: fk,
  type: z.enum(['adjust', 'expired', 'damaged']),
  qty: z.number('validation.required').int().refine((n) => n !== 0, 'validation.nonZero'),
  reason: z.string().trim().min(1, 'validation.required').max(255),
})
export type StockAdjustInput = z.infer<typeof StockAdjustInputSchema>

export const DrugInputSchema = DrugSchema.omit({ id: true }).extend({
  category_id: fk,
  unit_id: fk,
  sell_price: z.number('validation.required').nonnegative('validation.nonNegative'),
  min_stock: z.number('validation.required').int().nonnegative('validation.nonNegative'),
})
export type DrugInput = z.infer<typeof DrugInputSchema>

export const CategoryInputSchema = CategorySchema.omit({ id: true })
export const UnitInputSchema = UnitSchema.omit({ id: true })
export const SupplierInputSchema = SupplierSchema.omit({ id: true })
export type SupplierInput = z.infer<typeof SupplierInputSchema>
export const PatientInputSchema = PatientSchema.omit({ id: true }).extend({
  gender: GenderSchema,
  birth_year: z.number('validation.required').int().min(1900, 'validation.year').max(2100, 'validation.year'),
})
export type PatientInput = z.infer<typeof PatientInputSchema>
export const RoleInputSchema = RoleSchema.omit({ id: true })
export type RoleInput = z.infer<typeof RoleInputSchema>
export const SettingsInputSchema = ClinicSettingsSchema.omit({ id: true })
export type SettingsInput = z.infer<typeof SettingsInputSchema>

export const UserCreateInputSchema = z.object({
  role_id: fk,
  username: z
    .string()
    .min(3, 'validation.min3')
    .max(50)
    .regex(/^[a-z0-9._-]+$/i, 'validation.username'),
  full_name: z.string().min(1, 'validation.required').max(100),
  phone: z.string().max(20),
  is_active: z.boolean(),
  password: z.string().min(6, 'validation.password'),
})
export type UserCreateInput = z.infer<typeof UserCreateInputSchema>
export const UserUpdateInputSchema = UserCreateInputSchema.omit({ password: true })
export type UserUpdateInput = z.infer<typeof UserUpdateInputSchema>

export const LoginInputSchema = z.object({
  username: z.string().min(1, 'validation.required'),
  password: z.string().min(1, 'validation.required'),
})
export type LoginInput = z.infer<typeof LoginInputSchema>

export const ChangePasswordInputSchema = z
  .object({
    current: z.string().min(1, 'validation.required'),
    next: z.string().min(6, 'validation.password'),
    confirm: z.string(),
  })
  .refine((v) => v.next === v.confirm, { path: ['confirm'], message: 'validation.passwordMismatch' })
export type ChangePasswordInput = z.infer<typeof ChangePasswordInputSchema>

export const ProfileInputSchema = z.object({
  full_name: z.string().min(1, 'validation.required').max(100),
  phone: z.string().max(20),
})
export type ProfileInput = z.infer<typeof ProfileInputSchema>
