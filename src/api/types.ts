/** Response view-models returned by the API (enriched rows). */
import type { LotStatus } from '@/domain/lots'
import type {
  ActivityLog,
  Drug,
  DrugLot,
  Patient,
  Permission,
  Prescription,
  PrescriptionItem,
  PublicUser,
  Purchase,
  StockMovement,
} from '@/schemas'

export type ApiError = { message: string; code?: string; field?: string; [k: string]: unknown }

export type AuthResponse = { token: string; user: PublicUser; permissions: Permission[]; role_name: string }

export type UserRow = PublicUser & { role_name: string }

export type DrugRow = Drug & { category_name: string; unit_name: string; on_hand: number }

export type LotRow = DrugLot & {
  drug_name: string
  strength: string
  unit_name: string
  supplier_name: string
  status: LotStatus
  days_left: number
}

export type PurchaseRow = Purchase & { supplier_name: string; lot_count: number; created_by_name: string }

export type PrescriptionRow = Prescription & {
  patient_name: string
  doctor_name: string
  item_count: number
  total_amount: number
}

export type PrescriptionItemDetail = PrescriptionItem & {
  drug_name: string
  generic_name: string
  strength: string
  barcode: string
  unit_name: string
  lot_no: string | null
  expiry_date: string | null
}

export type PrescriptionDetail = {
  prescription: PrescriptionRow
  patient: Patient
  doctor: PublicUser
  dispenser: PublicUser | null
  items: PrescriptionItemDetail[]
}

export type ScanResponse = {
  result: 'match' | 'wrong_drug' | 'wrong_strength' | 'already_scanned' | 'unknown_barcode'
  scanned: { id: number; name: string; strength: string } | null
  expected: { id: number; drug_name: string; strength: string } | null
  detail: PrescriptionDetail
}

export type LowStockRow = {
  drug_id: number
  name: string
  strength: string
  unit_name: string
  on_hand: number
  min_stock: number
}

export type AlertsResponse = { near: LotRow[]; expired: LotRow[]; low: LowStockRow[] }

export type ReorderRow = LowStockRow & {
  daily_usage: number
  days_of_cover: number | null
  suggested_qty: number
  last_cost: number | null
  last_supplier: string | null
}

export type MovementRow = StockMovement & {
  drug_name: string
  lot_no: string
  user_name: string
}

export type ProfitRow = { month: string; revenue: number; cost: number; profit: number }
export type LossRow = { month: string; expired: number; damaged: number }
export type LossResponse = { months: LossRow[]; items: (MovementRow & { value: number })[] }
export type TopSellerRow = { drug_id: number; drug_name: string; strength: string; qty: number; revenue: number }
export type DeadStockRow = {
  drug_id: number
  drug_name: string
  strength: string
  on_hand: number
  value: number
  last_out: string | null
}
export type PurchaseCostPoint = {
  date: string
  supplier_id: number
  supplier_name: string
  cost_price: number
  lot_no: string
}
export type PurchaseCostsResponse = {
  points: PurchaseCostPoint[]
  suppliers: { supplier_id: number; supplier_name: string; avg_cost: number; last_cost: number; count: number }[]
}

export type DashboardResponse = {
  today_prescriptions: number
  pending: number
  near_expiry_lots: number
  low_stock: number
  revenue_this_month: number
  profit_this_month: number
  profit_last_month: number
  profit_by_month: ProfitRow[]
  expiring: LotRow[]
}

export type ActivityLogRow = ActivityLog & { user_name: string }

export type ImportRow = {
  barcode: string
  name: string
  generic_name: string
  strength: string
  category_id: number
  unit_id: number
  sell_price: number
  min_stock: number
  lot?: { lot_no: string; expiry_date: string; cost_price: number; qty: number }
}
export type ImportResponse = { created: number; updated: number; lots: number }
