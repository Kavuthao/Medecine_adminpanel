import { z } from 'zod'
import type { ActivityLogRow, ImportResponse, ImportRow } from '@/api/types'
import { exportDb, importDb } from '../db'
import { nextIdIn } from '../ids'
import { logActivity, receivePurchase, ServiceError } from '../services'
import { userName } from '../views'
import { q, route } from './route'

const ImportBodySchema = z.object({
  supplier_id: z.number().int().positive().nullable(),
  rows: z
    .array(
      z.object({
        barcode: z.string().min(1),
        name: z.string().min(1),
        generic_name: z.string(),
        strength: z.string(),
        category_id: z.number().int().positive(),
        unit_id: z.number().int().positive(),
        sell_price: z.number().nonnegative(),
        min_stock: z.number().int().nonnegative(),
        lot: z
          .object({
            lot_no: z.string().min(1),
            expiry_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            cost_price: z.number().nonnegative(),
            qty: z.number().int().positive(),
          })
          .optional(),
      }),
    )
    .min(1),
})

export const adminHandlers = [
  route('get', '/activity-logs', 'logs.view', (ctx): ActivityLogRow[] => {
    const userId = q(ctx, 'user_id')
    const table = q(ctx, 'table_name')
    const action = q(ctx, 'action')
    const from = q(ctx, 'from')
    const to = q(ctx, 'to')
    return ctx.s.activity_logs
      .filter(
        (l) =>
          (!userId || l.user_id === Number(userId)) &&
          (!table || l.table_name === table) &&
          (!action || l.action === action) &&
          (!from || l.created_at.slice(0, 10) >= from) &&
          (!to || l.created_at.slice(0, 10) <= to),
      )
      .slice(-500)
      .reverse()
      .map((l) => ({ ...l, user_name: userName(ctx.s, l.user_id) }))
  }),

  route('get', '/backup', 'backup.manage', () => exportDb()),

  route('post', '/restore', 'backup.manage', (ctx) => {
    try {
      importDb(ctx.body)
    } catch {
      throw new ServiceError(400, 'invalid_backup', 'The file is not a valid backup')
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
  }),

  route('post', '/import/drugs', 'drugs.manage', (ctx): ImportResponse => {
    const { rows, supplier_id } = ctx.parse(ImportBodySchema)
    const withLots = rows.filter((r) => r.lot)
    if (withLots.length && !supplier_id)
      throw new ServiceError(400, 'supplier_required', 'Supplier is required for initial stock', { field: 'supplier_id' })
    let created = 0
    let updated = 0
    const lots: { drug_id: number; row: ImportRow }[] = []
    for (const r of rows) {
      const { lot: _lot, ...fields } = r
      const existing = ctx.s.drugs.find((d) => d.barcode === r.barcode)
      if (existing) {
        Object.assign(existing, fields)
        updated++
        lots.push({ drug_id: existing.id, row: r })
      } else {
        const drug = { id: nextIdIn(ctx.s, 'drugs'), ...fields, is_active: true }
        ctx.s.drugs.push(drug)
        created++
        lots.push({ drug_id: drug.id, row: r })
      }
    }
    const lotInputs = lots.filter((l) => l.row.lot)
    if (lotInputs.length && supplier_id) {
      receivePurchase(
        ctx.s,
        {
          supplier_id,
          invoice_no: `IMPORT-${ctx.today.replaceAll('-', '')}`,
          purchase_date: ctx.today,
          lots: lotInputs.map(({ drug_id, row }) => ({
            drug_id,
            lot_no: row.lot!.lot_no,
            expiry_date: row.lot!.expiry_date,
            cost_price: row.lot!.cost_price,
            qty_received: row.lot!.qty,
          })),
        },
        ctx.user.id,
        ctx.now,
      )
    }
    logActivity(ctx.s, ctx.user.id, 'import', 'drugs', null, { created, updated, lots: lotInputs.length }, ctx.now)
    return { created, updated, lots: lotInputs.length }
  }),
]
