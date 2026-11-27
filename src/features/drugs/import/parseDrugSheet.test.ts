import { parseDrugSheet } from './parseDrugSheet'

const ctx = {
  categories: [{ id: 1, name: 'ຢາແກ້ປວດ' }],
  units: [{ id: 1, name: 'ເມັດ' }],
}
const base = {
  barcode: '8850000000001',
  name: 'Para',
  generic_name: 'Paracetamol',
  strength: '500mg',
  category: 'ຢາແກ້ປວດ',
  unit: 'ເມັດ',
  sell_price: 500,
  min_stock: 10,
}

describe('parseDrugSheet', () => {
  it('accepts a valid row without lot', () => {
    const r = parseDrugSheet([base], ctx)
    expect(r.errors).toEqual([])
    expect(r.valid[0]).toMatchObject({ barcode: '8850000000001', category_id: 1, unit_id: 1, sell_price: 500 })
    expect(r.valid[0].lot).toBeUndefined()
  })
  it('flags a barcode duplicated inside the file on the second row (row numbers are Excel rows)', () => {
    const r = parseDrugSheet([base, { ...base, name: 'Copy' }], ctx)
    expect(r.valid).toHaveLength(1)
    expect(r.errors).toEqual([{ row: 3, messages: [{ key: 'import.errors.duplicate', params: { row: 2 } }] }])
  })
  it('flags unknown unit and non-numeric price', () => {
    const r = parseDrugSheet([{ ...base, unit: 'box', sell_price: 'abc' }], ctx)
    expect(r.valid).toHaveLength(0)
    expect(r.errors[0].messages.map((m) => m.key).sort()).toEqual(['import.errors.number', 'import.errors.unknownUnit'])
  })
  it('parses an Excel serial expiry date and lot columns', () => {
    const r = parseDrugSheet([{ ...base, lot_no: 'A1', expiry_date: 46000, cost_price: 300, qty: 100 }], ctx)
    expect(r.errors).toEqual([])
    expect(r.valid[0].lot).toEqual({ lot_no: 'A1', expiry_date: '2025-12-09', cost_price: 300, qty: 100 })
  })
  it('accepts ISO and DD/MM/YYYY expiry strings', () => {
    const a = parseDrugSheet([{ ...base, lot_no: 'A1', expiry_date: '2027-03-31', cost_price: 300, qty: 1 }], ctx)
    const b = parseDrugSheet([{ ...base, lot_no: 'A1', expiry_date: '31/03/2027', cost_price: 300, qty: 1 }], ctx)
    expect(a.valid[0].lot?.expiry_date).toBe('2027-03-31')
    expect(b.valid[0].lot?.expiry_date).toBe('2027-03-31')
  })
  it('flags an incomplete lot', () => {
    const r = parseDrugSheet([{ ...base, lot_no: 'A1' }], ctx)
    expect(r.errors[0].messages[0].key).toBe('import.errors.lotIncomplete')
  })
  it('reports missing required columns once', () => {
    const { barcode: _b, ...noBarcode } = base
    const r = parseDrugSheet([noBarcode], ctx)
    expect(r.missingColumns).toEqual(['barcode'])
  })
})

import { utils } from 'xlsx'
import { sheetRows } from './parseDrugSheet'

describe('sheetRows', () => {
  it('keeps leading zeros of numeric barcodes formatted in Excel', () => {
    const ws = utils.aoa_to_sheet([['barcode', 'sell_price', 'expiry_date'], [123456789012, 500, 46000]])
    ws.A2.z = '0000000000000'
    const rows = sheetRows(ws)
    expect(rows[0].barcode).toBe('0123456789012')
    expect(rows[0].sell_price).toBe(500)
    expect(rows[0].expiry_date).toBe(46000)
  })
})
