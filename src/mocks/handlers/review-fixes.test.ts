import { db } from '@/mocks/db'
import type { AlertsResponse, DrugRow } from '@/api/types'
import { call, loginAs } from '@/test/api'

const item = { drug_id: 1, dose_qty: 1, times_per_day: 3, days: 5, meal_timing: 'after' }

describe('review fixes: transactional mutations', () => {
  it('a failed prescription create leaves no partial prescription behind', async () => {
    const doc = await loginAs('doctor')
    db.mutate((s) => {
      s.drugs.find((d) => d.id === 2)!.is_active = false
    })
    const before = db.get().prescriptions.length
    const items = db.get().prescription_items.length
    const res = await call('POST', '/prescriptions', { token: doc, body: { patient_id: 1, items: [item, { ...item, drug_id: 2 }] } })
    expect(res.status).toBe(400)
    // a later successful mutation must not persist the half-written state
    await call('POST', '/prescriptions', { token: doc, body: { patient_id: 1, items: [item] } })
    expect(db.get().prescriptions.length).toBe(before + 1)
    expect(db.get().prescription_items.length).toBe(items + 1)
  })

  it('a failed import leaves drugs untouched', async () => {
    const admin = await loginAs('admin')
    const before = db.get().drugs.length
    const res = await call('POST', '/import/drugs', {
      token: admin,
      body: {
        supplier_id: 999,
        rows: [{ barcode: 'NEW1', name: 'N', generic_name: '', strength: '', category_id: 1, unit_id: 1, sell_price: 1, min_stock: 0, lot: { lot_no: 'L', expiry_date: '2030-01-01', cost_price: 1, qty: 1 } }],
      },
    })
    expect(res.status).toBe(400)
    expect(db.get().drugs.length).toBe(before)
  })

  it('profile updates still apply to the current user', async () => {
    const doc = await loginAs('doctor')
    await call('PUT', '/auth/profile', { token: doc, body: { full_name: 'Dr New', phone: '1' } })
    expect(db.get().users.find((u) => u.username === 'doctor')!.full_name).toBe('Dr New')
  })
})

describe('review fixes: expired stock does not count as on hand', () => {
  it('a drug whose only stock is expired is low stock and shows 0 usable', async () => {
    const admin = await loginAs('admin')
    db.mutate((s) => {
      for (const l of s.drug_lots.filter((x) => x.drug_id === 1)) {
        l.expiry_date = '2020-01-01'
        l.qty_remaining = 500
      }
    })
    const alerts = await call<AlertsResponse>('GET', '/stock/alerts', { token: admin })
    expect(alerts.data.low.some((r) => r.drug_id === 1 && r.on_hand === 0)).toBe(true)
    const drugs = await call<DrugRow[]>('GET', '/drugs', { token: admin })
    expect(drugs.data.find((d) => d.id === 1)!.on_hand).toBe(0)
  })
})

describe('review fixes: admin lockout', () => {
  it('an admin cannot move themselves to a role without user management', async () => {
    const admin = await loginAs('admin')
    const res = await call<{ code: string }>('PUT', '/users/1', {
      token: admin,
      body: { role_id: 2, username: 'admin', full_name: 'A', phone: '', is_active: true },
    })
    expect(res.status).toBe(409)
    expect(db.get().users[0].role_id).toBe(1)
  })
  it('rejects an unknown role', async () => {
    const admin = await loginAs('admin')
    const res = await call('PUT', '/users/3', { token: admin, body: { role_id: 99, username: 'pharma', full_name: 'P', phone: '', is_active: true } })
    expect(res.status).toBe(400)
  })
})
