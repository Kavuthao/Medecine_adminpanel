import dayjs from 'dayjs'
import { utils, type WorkSheet } from 'xlsx'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import type { ImportRow } from '@/api/types'

dayjs.extend(customParseFormat)

export const REQUIRED_COLUMNS = ['barcode', 'name', 'category', 'unit', 'sell_price', 'min_stock'] as const
export const ALL_COLUMNS = [
  'barcode',
  'name',
  'generic_name',
  'strength',
  'category',
  'unit',
  'sell_price',
  'min_stock',
  'lot_no',
  'expiry_date',
  'cost_price',
  'qty',
] as const

export type RowMessage = { key: string; params?: Record<string, unknown> }
export type RowError = { row: number; messages: RowMessage[] }
export type ParsedRow = ImportRow & { row: number; isUpdate: boolean }
export type ParseResult = { valid: ParsedRow[]; errors: RowError[]; missingColumns: string[] }

type Ctx = {
  categories: { id: number; name: string }[]
  units: { id: number; name: string }[]
  existingBarcodes?: Set<string>
}

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim())
const blank = (v: unknown) => str(v) === ''

function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null
  const s = str(v).replace(/,/g, '')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Excel serial (days since 1899-12-30), ISO, or DD/MM/YYYY → YYYY-MM-DD */
export function parseExcelDate(v: unknown): string | null {
  if (typeof v === 'number' && Number.isFinite(v)) {
    return dayjs('1899-12-30').add(Math.floor(v), 'day').format('YYYY-MM-DD')
  }
  if (v instanceof Date && !Number.isNaN(v.getTime())) return dayjs(v).format('YYYY-MM-DD')
  const s = str(v)
  for (const f of ['YYYY-MM-DD', 'DD/MM/YYYY', 'D/M/YYYY', 'DD-MM-YYYY']) {
    const d = dayjs(s, f, true)
    if (d.isValid()) return d.format('YYYY-MM-DD')
  }
  return null
}

const norm = (s: string) => s.trim().toLowerCase()

/** Validates sheet rows (first data row = Excel row 2). */
export function parseDrugSheet(rows: Record<string, unknown>[], ctx: Ctx): ParseResult {
  const present = new Set(rows.flatMap((r) => Object.keys(r)))
  const missingColumns = rows.length ? REQUIRED_COLUMNS.filter((c) => !present.has(c)) : []
  if (missingColumns.length) return { valid: [], errors: [], missingColumns }

  const cats = new Map(ctx.categories.map((c) => [norm(c.name), c.id]))
  const units = new Map(ctx.units.map((u) => [norm(u.name), u.id]))
  const seen = new Map<string, number>()
  const valid: ParsedRow[] = []
  const errors: RowError[] = []

  rows.forEach((r, i) => {
    const row = i + 2
    const msgs: RowMessage[] = []
    for (const col of ['barcode', 'name', 'category', 'unit'] as const)
      if (blank(r[col])) msgs.push({ key: 'import.errors.required', params: { col } })

    const barcode = str(r.barcode)
    if (barcode) {
      const first = seen.get(barcode)
      if (first) msgs.push({ key: 'import.errors.duplicate', params: { row: first } })
      else seen.set(barcode, row)
    }
    const category_id = cats.get(norm(str(r.category)))
    if (!blank(r.category) && !category_id)
      msgs.push({ key: 'import.errors.unknownCategory', params: { value: str(r.category) } })
    const unit_id = units.get(norm(str(r.unit)))
    if (!blank(r.unit) && !unit_id) msgs.push({ key: 'import.errors.unknownUnit', params: { value: str(r.unit) } })

    const sell_price = num(r.sell_price)
    if (sell_price === null || sell_price < 0) msgs.push({ key: 'import.errors.number', params: { col: 'sell_price' } })
    const min_stock = blank(r.min_stock) ? 0 : num(r.min_stock)
    if (min_stock === null || min_stock < 0) msgs.push({ key: 'import.errors.number', params: { col: 'min_stock' } })

    let lot: ImportRow['lot']
    const lotCols = ['lot_no', 'expiry_date', 'cost_price', 'qty'] as const
    const anyLot = lotCols.some((c) => !blank(r[c]))
    if (anyLot) {
      if (lotCols.some((c) => blank(r[c]))) msgs.push({ key: 'import.errors.lotIncomplete' })
      else {
        const expiry_date = parseExcelDate(r.expiry_date)
        const cost_price = num(r.cost_price)
        const qty = num(r.qty)
        if (!expiry_date) msgs.push({ key: 'import.errors.date' })
        if (cost_price === null || cost_price < 0) msgs.push({ key: 'import.errors.number', params: { col: 'cost_price' } })
        if (qty === null || qty <= 0 || !Number.isInteger(qty)) msgs.push({ key: 'import.errors.number', params: { col: 'qty' } })
        if (expiry_date && cost_price !== null && qty !== null)
          lot = { lot_no: str(r.lot_no), expiry_date, cost_price, qty }
      }
    }

    if (msgs.length) {
      errors.push({ row, messages: msgs })
      return
    }
    valid.push({
      row,
      isUpdate: !!ctx.existingBarcodes?.has(barcode),
      barcode,
      name: str(r.name),
      generic_name: str(r.generic_name),
      strength: str(r.strength),
      category_id: category_id!,
      unit_id: unit_id!,
      sell_price: sell_price!,
      min_stock: Math.round(min_stock!),
      ...(lot ? { lot } : {}),
    })
  })
  return { valid, errors, missingColumns: [] }
}

/**
 * Sheet → row objects. Values stay raw (numbers, Excel date serials) except text-like
 * identifier columns, which use the displayed text so leading zeros survive.
 */
export function sheetRows(sheet: WorkSheet): Record<string, unknown>[] {
  const raw = utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' })
  const shown = utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false })
  return raw.map((r, i) => ({
    ...r,
    ...(r.barcode !== undefined ? { barcode: shown[i]?.barcode ?? r.barcode } : {}),
    ...(r.lot_no !== undefined ? { lot_no: shown[i]?.lot_no ?? r.lot_no } : {}),
  }))
}
