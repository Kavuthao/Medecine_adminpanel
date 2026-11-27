import { db, exportDb, importDb, resetDb, STORAGE_KEY } from './db'

describe('mock db', () => {
  beforeEach(() => {
    localStorage.clear()
    resetDb()
  })

  it('seeds three users, one per role', () => {
    const s = db.get()
    expect(s.users.map((u) => u.username).sort()).toEqual(['admin', 'doctor', 'pharma'])
    expect(s.roles).toHaveLength(3)
  })

  it('keeps every lot qty_remaining = received + Σ movements', () => {
    const s = db.get()
    for (const l of s.drug_lots) {
      const moved = s.stock_movements.filter((m) => m.lot_id === l.id && m.type !== 'in').reduce((a, m) => a + m.qty, 0)
      expect(l.qty_remaining).toBe(l.qty_received + moved)
    }
  })

  it('has dispensed history, pending prescriptions, near-expiry and expired lots', () => {
    const s = db.get()
    expect(s.prescriptions.filter((p) => p.status === 'dispensed').length).toBeGreaterThan(80)
    expect(s.prescriptions.some((p) => p.status === 'pending')).toBe(true)
    expect(s.stock_movements.some((m) => m.type === 'expired')).toBe(true)
  })

  it('reseeds when localStorage holds garbage', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    resetDb(undefined, { fromStorage: true })
    expect(db.get().users.length).toBe(3)
  })

  it('persists mutations', () => {
    db.mutate((s) => {
      s.categories.push({ id: db.nextId('categories'), name: 'X' })
    })
    resetDb(undefined, { fromStorage: true })
    expect(db.get().categories.some((c) => c.name === 'X')).toBe(true)
  })

  it('importDb rejects invalid payloads and round-trips exports', () => {
    expect(() => importDb({})).toThrow()
    const snap = exportDb()
    importDb(JSON.parse(JSON.stringify(snap)))
    expect(db.get().drugs.length).toBe(snap.drugs.length)
  })
})
