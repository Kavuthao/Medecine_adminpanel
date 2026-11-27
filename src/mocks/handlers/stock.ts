import dayjs from 'dayjs'
import { reorderSuggestion } from '@/domain/reorder'
import { PurchaseInputSchema, StockAdjustInputSchema } from '@/schemas'
import type { AlertsResponse, PurchaseRow, ReorderRow } from '@/api/types'
import type { DbState } from '../db'
import { adjustStock, receivePurchase } from '../services'
import { lotRow, movementRow, usableOnHand, userName } from '../views'
import { q, route } from './route'

function purchaseRow(s: DbState, id: number): PurchaseRow {
  const p = s.purchases.find((x) => x.id === id)!
  return {
    ...p,
    supplier_name: s.suppliers.find((x) => x.id === p.supplier_id)?.name ?? '',
    lot_count: s.drug_lots.filter((l) => l.purchase_id === p.id).length,
    created_by_name: userName(s, p.created_by),
  }
}

export function lowStock(s: DbState, today: string) {
  return s.drugs
    .filter((d) => d.is_active)
    .map((d) => ({
      drug_id: d.id,
      name: d.name,
      strength: d.strength,
      unit_name: s.units.find((u) => u.id === d.unit_id)?.name ?? '',
      on_hand: usableOnHand(s, d.id, today),
      min_stock: d.min_stock,
    }))
    .filter((r) => r.on_hand < r.min_stock)
}

export function alerts(s: DbState, today: string): AlertsResponse {
  const lots = s.drug_lots.filter((l) => l.qty_remaining > 0).map((l) => lotRow(s, l, today))
  return {
    near: lots.filter((l) => l.status === 'near').sort((a, b) => a.days_left - b.days_left),
    expired: lots.filter((l) => l.status === 'expired').sort((a, b) => a.days_left - b.days_left),
    low: lowStock(s, today),
  }
}

export const stockHandlers = [
  route('get', '/purchases', 'stock.read', ({ s }) =>
    [...s.purchases].reverse().map((p) => purchaseRow(s, p.id)),
  ),
  route('get', '/purchases/:id', 'stock.read', ({ s, params, today }) => ({
    purchase: purchaseRow(s, Number(params.id)),
    lots: s.drug_lots.filter((l) => l.purchase_id === Number(params.id)).map((l) => lotRow(s, l, today)),
  })),
  route('post', '/purchases', 'stock.receive', (ctx) => {
    const p = receivePurchase(ctx.s, ctx.parse(PurchaseInputSchema), ctx.user.id, ctx.now)
    return purchaseRow(ctx.s, p.id)
  }),

  route('get', '/lots', 'stock.read', (ctx) => {
    const drugId = q(ctx, 'drug_id')
    const status = q(ctx, 'status')
    const inStock = q(ctx, 'in_stock') === '1'
    return ctx.s.drug_lots
      .filter((l) => (!drugId || l.drug_id === Number(drugId)) && (!inStock || l.qty_remaining > 0))
      .map((l) => lotRow(ctx.s, l, ctx.today))
      .filter((l) => !status || l.status === status)
      .sort((a, b) => a.expiry_date.localeCompare(b.expiry_date))
  }),

  route('post', '/stock/adjust', 'stock.adjust', (ctx) =>
    movementRow(ctx.s, adjustStock(ctx.s, ctx.parse(StockAdjustInputSchema), ctx.user.id, ctx.now)),
  ),

  route('get', '/stock/movements', 'stock.read', (ctx) => {
    const type = q(ctx, 'type')
    const lotId = q(ctx, 'lot_id')
    const drugId = q(ctx, 'drug_id')
    const lotIds = drugId
      ? new Set(ctx.s.drug_lots.filter((l) => l.drug_id === Number(drugId)).map((l) => l.id))
      : null
    return ctx.s.stock_movements
      .filter(
        (m) =>
          (!type || m.type === type) &&
          (!lotId || m.lot_id === Number(lotId)) &&
          (!lotIds || lotIds.has(m.lot_id)),
      )
      .slice(-1000)
      .reverse()
      .map((m) => movementRow(ctx.s, m))
  }),

  route('get', '/stock/alerts', null, ({ s, today }) => alerts(s, today)),

  route('get', '/stock/reorder', 'stock.read', (ctx) => {
    const windowDays = Number(q(ctx, 'window') ?? 30)
    const leadDays = Number(q(ctx, 'lead') ?? 7)
    const coverDays = Number(q(ctx, 'cover') ?? 14)
    const since = dayjs(ctx.today).subtract(windowDays, 'day').format('YYYY-MM-DD')
    const lotDrug = new Map(ctx.s.drug_lots.map((l) => [l.id, l.drug_id]))
    const out = new Map<number, number>()
    for (const m of ctx.s.stock_movements) {
      if (m.type !== 'out' || m.created_at.slice(0, 10) < since) continue
      const d = lotDrug.get(m.lot_id)!
      out.set(d, (out.get(d) ?? 0) + Math.abs(m.qty))
    }
    const rows: ReorderRow[] = ctx.s.drugs
      .filter((d) => d.is_active)
      .map((d) => {
        // Usable stock only: expired lots cannot cover demand
        const hand = ctx.s.drug_lots
          .filter((l) => l.drug_id === d.id && l.expiry_date >= ctx.today)
          .reduce((a, l) => a + l.qty_remaining, 0)
        const r = reorderSuggestion({
          onHand: hand,
          outLastNDays: out.get(d.id) ?? 0,
          windowDays,
          leadDays,
          coverDays,
        })
        const lastLot = [...ctx.s.drug_lots].reverse().find((l) => l.drug_id === d.id)
        const lastPurchase = lastLot && ctx.s.purchases.find((p) => p.id === lastLot.purchase_id)
        return {
          drug_id: d.id,
          name: d.name,
          strength: d.strength,
          unit_name: ctx.s.units.find((u) => u.id === d.unit_id)?.name ?? '',
          on_hand: hand,
          min_stock: d.min_stock,
          daily_usage: r.dailyUsage,
          days_of_cover: Number.isFinite(r.daysOfCover) ? r.daysOfCover : null,
          suggested_qty: Math.max(r.suggestedQty, d.min_stock - hand),
          last_cost: lastLot?.cost_price ?? null,
          last_supplier: ctx.s.suppliers.find((x) => x.id === lastPurchase?.supplier_id)?.name ?? null,
        }
      })
      .sort((a, b) => (a.days_of_cover ?? 1e9) - (b.days_of_cover ?? 1e9))
    return rows
  }),
]
