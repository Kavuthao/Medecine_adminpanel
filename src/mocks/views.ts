/** Builds enriched API rows from raw tables. */
import { daysUntil, lotStatus } from '@/domain/lots'
import type { DrugLot, Prescription, PrescriptionItem, StockMovement } from '@/schemas'
import type {
  DrugRow,
  LotRow,
  MovementRow,
  PrescriptionDetail,
  PrescriptionItemDetail,
  PrescriptionRow,
} from '@/api/types'
import type { DbState } from './db'

const strip = <T extends { password_hash: string }>(u: T) => {
  const { password_hash: _p, ...rest } = u
  return rest
}
export const publicUser = strip

export function onHand(s: DbState, drugId: number) {
  return s.drug_lots.filter((l) => l.drug_id === drugId).reduce((a, l) => a + l.qty_remaining, 0)
}

/** Stock usable today (excludes expired lots) */
export function usableOnHand(s: DbState, drugId: number, today: string) {
  return s.drug_lots
    .filter((l) => l.drug_id === drugId && l.expiry_date >= today)
    .reduce((a, l) => a + l.qty_remaining, 0)
}

/** on_hand = usable stock (expired lots excluded): what can actually be dispensed today */
export function drugRow(s: DbState, drugId: number, today: string): DrugRow {
  const d = s.drugs.find((x) => x.id === drugId)!
  return {
    ...d,
    category_name: s.categories.find((c) => c.id === d.category_id)?.name ?? '',
    unit_name: s.units.find((u) => u.id === d.unit_id)?.name ?? '',
    on_hand: usableOnHand(s, d.id, today),
  }
}

export function lotRow(s: DbState, l: DrugLot, today: string): LotRow {
  const d = s.drugs.find((x) => x.id === l.drug_id)
  const p = s.purchases.find((x) => x.id === l.purchase_id)
  return {
    ...l,
    drug_name: d?.name ?? '',
    strength: d?.strength ?? '',
    unit_name: s.units.find((u) => u.id === d?.unit_id)?.name ?? '',
    supplier_name: s.suppliers.find((x) => x.id === p?.supplier_id)?.name ?? '',
    status: lotStatus(l.expiry_date, today, s.clinic_settings.expiry_alert_days),
    days_left: daysUntil(l.expiry_date, today),
  }
}

export const userName = (s: DbState, id: number | null) =>
  s.users.find((u) => u.id === id)?.full_name ?? ''

export function prescriptionRow(s: DbState, p: Prescription): PrescriptionRow {
  const items = s.prescription_items.filter((i) => i.prescription_id === p.id)
  return {
    ...p,
    patient_name: s.patients.find((x) => x.id === p.patient_id)?.full_name ?? '',
    doctor_name: userName(s, p.doctor_id),
    item_count: new Set(items.map((i) => i.drug_id)).size,
    total_amount: items.reduce((a, i) => a + i.total_qty * i.sell_price, 0),
  }
}

export function itemDetail(s: DbState, i: PrescriptionItem): PrescriptionItemDetail {
  const d = s.drugs.find((x) => x.id === i.drug_id)!
  const lot = i.lot_id ? s.drug_lots.find((l) => l.id === i.lot_id) : undefined
  return {
    ...i,
    drug_name: d.name,
    generic_name: d.generic_name,
    strength: d.strength,
    barcode: d.barcode,
    unit_name: s.units.find((u) => u.id === d.unit_id)?.name ?? '',
    lot_no: lot?.lot_no ?? null,
    expiry_date: lot?.expiry_date ?? null,
  }
}

export function prescriptionDetail(s: DbState, id: number): PrescriptionDetail | null {
  const p = s.prescriptions.find((x) => x.id === id)
  if (!p) return null
  const doctor = s.users.find((u) => u.id === p.doctor_id)!
  const dispenser = p.dispensed_by ? s.users.find((u) => u.id === p.dispensed_by) : undefined
  return {
    prescription: prescriptionRow(s, p),
    patient: s.patients.find((x) => x.id === p.patient_id)!,
    doctor: publicUser(doctor),
    dispenser: dispenser ? publicUser(dispenser) : null,
    items: s.prescription_items
      .filter((i) => i.prescription_id === p.id)
      .sort((a, b) => a.drug_id - b.drug_id || a.id - b.id)
      .map((i) => itemDetail(s, i)),
  }
}

export function movementRow(s: DbState, m: StockMovement): MovementRow {
  const lot = s.drug_lots.find((l) => l.id === m.lot_id)
  return {
    ...m,
    drug_name: s.drugs.find((d) => d.id === lot?.drug_id)?.name ?? '',
    lot_no: lot?.lot_no ?? '',
    user_name: userName(s, m.created_by),
  }
}
