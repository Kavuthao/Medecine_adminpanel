/**
 * Domain mutations over DbState. Shared by the seed generator and MSW handlers so the
 * fake backend keeps the same invariants (stock = received + movements) everywhere.
 */
import dayjs from 'dayjs'
import { calcTotalQty } from '@/domain/dosing'
import { allocateFefo, InsufficientStockError, type Allocation } from '@/domain/fefo'
import type {
  PrescriptionInput,
  PrescriptionItem,
  PurchaseInput,
  StockAdjustInput,
} from '@/schemas'
import { PrescriptionInputSchema } from '@/schemas'
import type { DbState } from './db'
import { nextIdIn } from './ids'

export class ServiceError extends Error {
  status: number
  code: string
  data?: Record<string, unknown>
  constructor(status: number, code: string, message: string, data?: Record<string, unknown>) {
    super(message)
    this.status = status
    this.code = code
    this.data = data
  }
}

export function logActivity(
  s: DbState,
  user_id: number,
  action: string,
  table_name: string,
  record_id: number | null,
  detail: Record<string, unknown> | null,
  now: string,
) {
  s.activity_logs.push({
    id: nextIdIn(s, 'activity_logs'),
    user_id,
    action,
    table_name,
    record_id,
    detail,
    created_at: now,
  })
}

export function receivePurchase(s: DbState, input: PurchaseInput, userId: number, now: string) {
  if (!s.suppliers.some((x) => x.id === input.supplier_id))
    throw new ServiceError(400, 'supplier_not_found', 'Supplier not found')
  for (const l of input.lots)
    if (!s.drugs.some((d) => d.id === l.drug_id))
      throw new ServiceError(400, 'drug_not_found', `Drug ${l.drug_id} not found`)

  const purchase = {
    id: nextIdIn(s, 'purchases'),
    supplier_id: input.supplier_id,
    invoice_no: input.invoice_no,
    purchase_date: input.purchase_date,
    total_cost: input.lots.reduce((sum, l) => sum + l.cost_price * l.qty_received, 0),
    created_by: userId,
  }
  s.purchases.push(purchase)
  for (const l of input.lots) {
    const lot = {
      id: nextIdIn(s, 'drug_lots'),
      drug_id: l.drug_id,
      purchase_id: purchase.id,
      lot_no: l.lot_no,
      expiry_date: l.expiry_date,
      cost_price: l.cost_price,
      qty_received: l.qty_received,
      qty_remaining: l.qty_received,
    }
    s.drug_lots.push(lot)
    s.stock_movements.push({
      id: nextIdIn(s, 'stock_movements'),
      lot_id: lot.id,
      type: 'in',
      qty: l.qty_received,
      ref_id: purchase.id,
      reason: '',
      created_by: userId,
      created_at: now,
    })
  }
  logActivity(s, userId, 'create', 'purchases', purchase.id, { after: purchase, lots: input.lots.length }, now)
  return purchase
}

function nextPrescriptionNo(s: DbState, now: string) {
  const day = dayjs(now).format('YYYYMMDD')
  const prefix = `RX-${day}-`
  const n = s.prescriptions.filter((p) => p.prescription_no.startsWith(prefix)).length + 1
  return `${prefix}${String(n).padStart(4, '0')}`
}

export function createPrescription(s: DbState, raw: PrescriptionInput, doctorId: number, now: string) {
  const parsed = PrescriptionInputSchema.safeParse(raw)
  if (!parsed.success)
    throw new ServiceError(400, 'validation', 'Invalid prescription', { issues: parsed.error.issues })
  const input = parsed.data
  if (!s.patients.some((p) => p.id === input.patient_id))
    throw new ServiceError(400, 'patient_not_found', 'Patient not found')

  const rx = {
    id: nextIdIn(s, 'prescriptions'),
    prescription_no: nextPrescriptionNo(s, now),
    patient_id: input.patient_id,
    doctor_id: doctorId,
    status: 'pending' as const,
    created_at: now,
    dispensed_by: null,
    dispensed_at: null,
  }
  s.prescriptions.push(rx)
  for (const it of input.items) {
    const drug = s.drugs.find((d) => d.id === it.drug_id && d.is_active)
    if (!drug) throw new ServiceError(400, 'drug_not_found', `Drug ${it.drug_id} not available`)
    s.prescription_items.push({
      id: nextIdIn(s, 'prescription_items'),
      prescription_id: rx.id,
      drug_id: it.drug_id,
      dose_qty: it.dose_qty,
      times_per_day: it.times_per_day,
      days: it.days,
      meal_timing: it.meal_timing,
      total_qty: calcTotalQty(it.dose_qty, it.times_per_day, it.days),
      note: it.note ?? '',
      lot_id: null,
      sell_price: drug.sell_price,
      is_scanned: false,
    })
  }
  logActivity(s, doctorId, 'create', 'prescriptions', rx.id, { after: rx }, now)
  return rx
}

export type ScanResult =
  | 'match'
  | 'wrong_drug'
  | 'wrong_strength'
  | 'already_scanned'
  | 'unknown_barcode'

export function scanBarcode(s: DbState, rxId: number, barcode: string) {
  const rx = getPendingRx(s, rxId)
  const items = s.prescription_items.filter((i) => i.prescription_id === rx.id)
  const scanned = s.drugs.find((d) => d.barcode === barcode.trim())
  if (!scanned) return { result: 'unknown_barcode' as ScanResult, scanned: null, item: null }

  const same = items.filter((i) => i.drug_id === scanned.id)
  if (same.length) {
    const next = same.find((i) => !i.is_scanned)
    if (!next) return { result: 'already_scanned' as ScanResult, scanned, item: same[0] }
    next.is_scanned = true
    return { result: 'match' as ScanResult, scanned, item: next }
  }
  const key = (scanned.generic_name || scanned.name).toLowerCase()
  const sameGeneric = items.find((i) => {
    const d = s.drugs.find((x) => x.id === i.drug_id)
    return !i.is_scanned && d && (d.generic_name || d.name).toLowerCase() === key
  })
  if (sameGeneric) return { result: 'wrong_strength' as ScanResult, scanned, item: sameGeneric }
  return { result: 'wrong_drug' as ScanResult, scanned, item: null }
}

function getPendingRx(s: DbState, rxId: number) {
  const rx = s.prescriptions.find((p) => p.id === rxId)
  if (!rx) throw new ServiceError(404, 'not_found', 'Prescription not found')
  if (rx.status !== 'pending') throw new ServiceError(409, 'not_pending', 'Prescription is not pending')
  return rx
}

/** Allocates lots FEFO per item, atomically: validates everything before writing. */
export function dispensePrescription(s: DbState, rxId: number, userId: number, now: string) {
  const rx = getPendingRx(s, rxId)
  const items = s.prescription_items.filter((i) => i.prescription_id === rx.id)
  if (items.some((i) => !i.is_scanned))
    throw new ServiceError(409, 'not_scanned', 'All items must be scanned before dispensing')

  const today = now.slice(0, 10)
  const remaining = new Map(s.drug_lots.map((l) => [l.id, l.qty_remaining]))
  const plan: { item: PrescriptionItem; allocations: Allocation[] }[] = []
  for (const item of items) {
    const lots = s.drug_lots
      .filter((l) => l.drug_id === item.drug_id)
      .map((l) => ({ ...l, qty_remaining: remaining.get(l.id) ?? 0 }))
    try {
      const allocations = allocateFefo(lots, item.total_qty, today)
      for (const a of allocations) remaining.set(a.lot_id, (remaining.get(a.lot_id) ?? 0) - a.qty)
      plan.push({ item, allocations })
    } catch (e) {
      if (e instanceof InsufficientStockError) {
        const drug = s.drugs.find((d) => d.id === item.drug_id)
        throw new ServiceError(409, 'insufficient_stock', `Insufficient stock for ${drug?.name}`, {
          drug_id: item.drug_id,
          drug_name: drug?.name,
          available: e.available,
          requested: e.requested,
        })
      }
      throw e
    }
  }

  for (const { item, allocations } of plan) {
    allocations.forEach((a, idx) => {
      let row = item
      if (idx === 0) {
        item.lot_id = a.lot_id
        item.total_qty = a.qty
      } else {
        row = { ...item, id: nextIdIn(s, 'prescription_items'), lot_id: a.lot_id, total_qty: a.qty }
        s.prescription_items.push(row)
      }
      const lot = s.drug_lots.find((l) => l.id === a.lot_id)!
      lot.qty_remaining -= a.qty
      s.stock_movements.push({
        id: nextIdIn(s, 'stock_movements'),
        lot_id: a.lot_id,
        type: 'out',
        qty: -a.qty,
        ref_id: row.id,
        reason: '',
        created_by: userId,
        created_at: now,
      })
    })
  }
  rx.status = 'dispensed'
  rx.dispensed_by = userId
  rx.dispensed_at = now
  logActivity(s, userId, 'dispense', 'prescriptions', rx.id, { prescription_no: rx.prescription_no }, now)
  return rx
}

export function cancelPrescription(s: DbState, rxId: number, userId: number, now: string) {
  const rx = getPendingRx(s, rxId)
  rx.status = 'cancelled'
  logActivity(s, userId, 'cancel', 'prescriptions', rx.id, { prescription_no: rx.prescription_no }, now)
  return rx
}

export function adjustStock(s: DbState, input: StockAdjustInput, userId: number, now: string) {
  const lot = s.drug_lots.find((l) => l.id === input.lot_id)
  if (!lot) throw new ServiceError(404, 'not_found', 'Lot not found')
  const qty = input.type === 'adjust' ? input.qty : -Math.abs(input.qty)
  if (lot.qty_remaining + qty < 0)
    throw new ServiceError(409, 'negative_stock', 'Adjustment would make stock negative', {
      available: lot.qty_remaining,
    })
  const before = lot.qty_remaining
  lot.qty_remaining += qty
  const mv = {
    id: nextIdIn(s, 'stock_movements'),
    lot_id: lot.id,
    type: input.type,
    qty,
    ref_id: null,
    reason: input.reason,
    created_by: userId,
    created_at: now,
  }
  s.stock_movements.push(mv)
  logActivity(
    s,
    userId,
    input.type,
    'drug_lots',
    lot.id,
    { before: { qty_remaining: before }, after: { qty_remaining: lot.qty_remaining }, reason: input.reason },
    now,
  )
  return mv
}
