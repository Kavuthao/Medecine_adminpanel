import {
  PrescriptionInputSchema,
  PrescriptionItemInputSchema,
  PurchaseInputSchema,
  StockAdjustInputSchema,
} from '.'

const item = { drug_id: 1, dose_qty: 1, times_per_day: 3, days: 5, meal_timing: 'after' }

describe('input schemas', () => {
  it('requires meal_timing on a prescription item', () => {
    const { meal_timing: _m, ...rest } = item
    expect(PrescriptionItemInputSchema.safeParse(rest).success).toBe(false)
  })
  it('rejects dose_qty of 0', () => {
    expect(PrescriptionItemInputSchema.safeParse({ ...item, dose_qty: 0 }).success).toBe(false)
  })
  it('accepts a complete prescription', () => {
    expect(PrescriptionInputSchema.safeParse({ patient_id: 1, items: [item] }).success).toBe(true)
  })
  it('rejects a prescription with no items', () => {
    expect(PrescriptionInputSchema.safeParse({ patient_id: 1, items: [] }).success).toBe(false)
  })
  it('rejects a purchase with no lots', () => {
    const p = { supplier_id: 1, invoice_no: 'INV-1', purchase_date: '2026-11-01', lots: [] }
    expect(PurchaseInputSchema.safeParse(p).success).toBe(false)
  })
  it('accepts a valid purchase', () => {
    const p = {
      supplier_id: 1,
      invoice_no: 'INV-1',
      purchase_date: '2026-11-01',
      lots: [{ drug_id: 1, lot_no: 'A1', expiry_date: '2027-11-01', cost_price: 1000, qty_received: 10 }],
    }
    expect(PurchaseInputSchema.safeParse(p).success).toBe(true)
  })
  it('requires a reason for stock adjustment', () => {
    expect(StockAdjustInputSchema.safeParse({ lot_id: 1, type: 'damaged', qty: -2, reason: '' }).success).toBe(false)
    expect(StockAdjustInputSchema.safeParse({ lot_id: 1, type: 'damaged', qty: -2, reason: 'ແຕກ' }).success).toBe(true)
  })
})

describe('validation messages are i18n keys', () => {
  it('uses keys for integer and max errors', () => {
    const r = PrescriptionItemInputSchema.safeParse({ ...item, times_per_day: 1.5, days: 400 })
    expect(r.success).toBe(false)
    for (const i of r.error!.issues) expect(i.message).toMatch(/^validation\./)
  })
})
