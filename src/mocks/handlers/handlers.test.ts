import { db } from '@/mocks/db'
import type { PrescriptionDetail, ScanResponse } from '@/api/types'
import { call, loginAs } from '@/test/api'

const item = { drug_id: 1, dose_qty: 1, times_per_day: 3, days: 5, meal_timing: 'after' }

async function newRx(token: string, items: unknown[] = [item]) {
  const res = await call<{ id: number; prescription_no: string }>('POST', '/prescriptions', {
    token,
    body: { patient_id: 1, items },
  })
  return res
}

describe('auth', () => {
  it('logs in with valid credentials', async () => {
    const res = await call<{ token: string; permissions: string[] }>('POST', '/auth/login', {
      body: { username: 'doctor', password: 'doctor123' },
    })
    expect(res.status).toBe(200)
    expect(res.data.permissions).toContain('prescriptions.write')
  })
  it('rejects bad password', async () => {
    const res = await call('POST', '/auth/login', { body: { username: 'doctor', password: 'x' } })
    expect(res.status).toBe(401)
  })
  it('rejects inactive users at login and with an old token', async () => {
    const token = await loginAs('pharma')
    db.mutate((s) => {
      s.users.find((u) => u.username === 'pharma')!.is_active = false
    })
    expect((await call('POST', '/auth/login', { body: { username: 'pharma', password: 'pharma123' } })).status).toBe(401)
    expect((await call('GET', '/auth/me', { token })).status).toBe(401)
  })
  it('requires a token', async () => {
    expect((await call('GET', '/drugs')).status).toBe(401)
  })
  it('forbids doctors from receiving stock', async () => {
    const token = await loginAs('doctor')
    const res = await call('POST', '/purchases', {
      token,
      body: { supplier_id: 1, invoice_no: 'X', purchase_date: '2026-11-01', lots: [] },
    })
    expect(res.status).toBe(403)
  })
})

describe('prescriptions', () => {
  it('rejects an item without meal_timing', async () => {
    const token = await loginAs('doctor')
    const { meal_timing: _m, ...rest } = item
    expect((await newRx(token, [rest])).status).toBe(400)
  })
  it('creates with computed total_qty and RX number', async () => {
    const token = await loginAs('doctor')
    const res = await newRx(token, [{ ...item, dose_qty: 0.5 }])
    expect(res.status).toBe(201)
    expect(res.data.prescription_no).toMatch(/^RX-\d{8}-\d{4}$/)
    const detail = await call<PrescriptionDetail>('GET', `/prescriptions/${res.data.id}`, { token })
    expect(detail.data.items[0].total_qty).toBe(8)
  })
})

describe('scan & dispense', () => {
  it('flags wrong drug and wrong strength', async () => {
    const doc = await loginAs('doctor')
    const ph = await loginAs('pharma')
    // drug 6 = Amoxil 500, drug 7 = Amoxil 250, drug 1 = Para 500
    const { data } = await newRx(doc, [{ ...item, drug_id: 6 }])
    const s = db.get()
    const bc = (id: number) => s.drugs.find((d) => d.id === id)!.barcode
    const wrong = await call<ScanResponse>('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: bc(1) } })
    expect(wrong.data.result).toBe('wrong_drug')
    const strength = await call<ScanResponse>('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: bc(7) } })
    expect(strength.data.result).toBe('wrong_strength')
    const ok = await call<ScanResponse>('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: bc(6) } })
    expect(ok.data.result).toBe('match')
    const again = await call<ScanResponse>('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: bc(6) } })
    expect(again.data.result).toBe('already_scanned')
  })

  it('refuses to dispense with insufficient stock and writes nothing', async () => {
    const doc = await loginAs('doctor')
    const ph = await loginAs('pharma')
    const { data } = await newRx(doc, [{ ...item, drug_id: 1, dose_qty: 100, times_per_day: 24, days: 365 }])
    const s = db.get()
    await call('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: s.drugs[0].barcode } })
    const before = JSON.stringify(s.drug_lots)
    const moves = s.stock_movements.length
    const res = await call<{ code: string }>('POST', `/prescriptions/${data.id}/dispense`, { token: ph })
    expect(res.status).toBe(409)
    expect(res.data.code).toBe('insufficient_stock')
    expect(JSON.stringify(db.get().drug_lots)).toBe(before)
    expect(db.get().stock_movements.length).toBe(moves)
    expect(db.get().prescriptions.find((p) => p.id === data.id)!.status).toBe('pending')
  })

  it('refuses to dispense unscanned items', async () => {
    const doc = await loginAs('doctor')
    const ph = await loginAs('pharma')
    const { data } = await newRx(doc)
    expect((await call('POST', `/prescriptions/${data.id}/dispense`, { token: ph })).status).toBe(409)
  })

  it('splits an item across two lots FEFO', async () => {
    const doc = await loginAs('doctor')
    const ph = await loginAs('pharma')
    const today = new Date().toISOString().slice(0, 10)
    db.mutate((s) => {
      for (const l of s.drug_lots.filter((x) => x.drug_id === 3)) l.qty_remaining = 0
      s.drug_lots.push(
        { id: 9001, drug_id: 3, purchase_id: 1, lot_no: 'LATE', expiry_date: '2030-01-01', cost_price: 600, qty_received: 50, qty_remaining: 50 },
        { id: 9002, drug_id: 3, purchase_id: 1, lot_no: 'SOON', expiry_date: '2029-01-01', cost_price: 600, qty_received: 4, qty_remaining: 4 },
      )
      expect(today).toBeTruthy()
    })
    const { data } = await newRx(doc, [{ ...item, drug_id: 3, dose_qty: 1, times_per_day: 2, days: 5 }])
    await call('POST', `/prescriptions/${data.id}/scan`, { token: ph, body: { barcode: db.get().drugs[2].barcode } })
    const moves = db.get().stock_movements.length
    const res = await call<PrescriptionDetail>('POST', `/prescriptions/${data.id}/dispense`, { token: ph })
    expect(res.status).toBe(200)
    expect(res.data.items.map((i) => [i.lot_no, i.total_qty])).toEqual([
      ['SOON', 4],
      ['LATE', 6],
    ])
    expect(db.get().stock_movements.length).toBe(moves + 2)
  })
})

describe('stock', () => {
  it('adjust writes a movement and an activity log', async () => {
    const ph = await loginAs('pharma')
    const lot = { ...db.get().drug_lots.find((l) => l.qty_remaining > 5)! }
    const logs = db.get().activity_logs.length
    const res = await call('POST', '/stock/adjust', {
      token: ph,
      body: { lot_id: lot.id, type: 'damaged', qty: 2, reason: 'ແຕກ' },
    })
    expect(res.status).toBe(201)
    expect(db.get().drug_lots.find((l) => l.id === lot.id)!.qty_remaining).toBe(lot.qty_remaining - 2)
    expect(db.get().activity_logs.length).toBe(logs + 1)
  })
  it('receiving a purchase creates lots and in-movements', async () => {
    const ph = await loginAs('pharma')
    const res = await call<{ id: number; total_cost: number }>('POST', '/purchases', {
      token: ph,
      body: {
        supplier_id: 1,
        invoice_no: 'T-1',
        purchase_date: '2026-11-27',
        lots: [
          { drug_id: 1, lot_no: 'N1', expiry_date: '2028-01-01', cost_price: 300, qty_received: 100 },
          { drug_id: 2, lot_no: 'N2', expiry_date: '2028-01-01', cost_price: 12000, qty_received: 5 },
        ],
      },
    })
    expect(res.status).toBe(201)
    expect(res.data.total_cost).toBe(90000)
    expect(db.get().drug_lots.filter((l) => l.purchase_id === res.data.id)).toHaveLength(2)
  })
})

describe('master data', () => {
  it('rejects duplicate barcodes with field info', async () => {
    const admin = await loginAs('admin')
    const d = db.get().drugs[0]
    const { id: _id, ...rest } = d
    const res = await call<{ field: string }>('POST', '/drugs', { token: admin, body: { ...rest, name: 'Copy' } })
    expect(res.status).toBe(409)
    expect(res.data.field).toBe('barcode')
  })
})
