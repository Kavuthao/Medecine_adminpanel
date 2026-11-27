import dayjs from 'dayjs'
import { deadStock, lossByMonth, profitByMonth, topSellers } from '@/domain/analytics'
import type {
  DashboardResponse,
  DeadStockRow,
  LossResponse,
  PurchaseCostsResponse,
  TopSellerRow,
} from '@/api/types'
import type { DbState } from '../db'
import { lotRow, movementRow, onHand } from '../views'
import { alerts } from './stock'
import { q, route } from './route'

/** Restrict prescriptions to those dispensed within [from, to] (inclusive, YYYY-MM-DD). */
function inRange(s: DbState, from: string, to: string) {
  return s.prescriptions.filter((p) => {
    const at = (p.dispensed_at ?? p.created_at).slice(0, 10)
    return at >= from && at <= to
  })
}

function range(ctx: { url: URL; today: string }, defaultMonths = 6) {
  const to = ctx.url.searchParams.get('to') ?? ctx.today
  const from =
    ctx.url.searchParams.get('from') ??
    dayjs(ctx.today).subtract(defaultMonths - 1, 'month').startOf('month').format('YYYY-MM-DD')
  return { from, to }
}

function fillMonths<T extends { month: string }>(rows: T[], from: string, to: string, empty: (m: string) => T) {
  const out: T[] = []
  for (let m = dayjs(from).startOf('month'); !m.isAfter(dayjs(to), 'month'); m = m.add(1, 'month')) {
    const key = m.format('YYYY-MM')
    out.push(rows.find((r) => r.month === key) ?? empty(key))
  }
  return out
}

export const reportHandlers = [
  route('get', '/reports/profit', 'reports.view', (ctx) => {
    const { from, to } = range(ctx)
    const rows = profitByMonth(ctx.s.prescription_items, ctx.s.drug_lots, inRange(ctx.s, from, to))
    return fillMonths(rows, from, to, (month) => ({ month, revenue: 0, cost: 0, profit: 0 }))
  }),

  route('get', '/reports/top-sellers', 'reports.view', (ctx): TopSellerRow[] => {
    const days = Number(q(ctx, 'days') ?? 90)
    const limit = Number(q(ctx, 'limit') ?? 10)
    const from = dayjs(ctx.today).subtract(days, 'day').format('YYYY-MM-DD')
    return topSellers(ctx.s.prescription_items, inRange(ctx.s, from, ctx.today), limit).map((r) => {
      const d = ctx.s.drugs.find((x) => x.id === r.drug_id)!
      return { ...r, drug_name: d.name, strength: d.strength }
    })
  }),

  route('get', '/reports/dead-stock', 'reports.view', (ctx): DeadStockRow[] => {
    const days = Number(q(ctx, 'days') ?? 60)
    return deadStock(ctx.s.drugs, ctx.s.drug_lots, ctx.s.stock_movements, days, ctx.today)
      .map((r) => {
        const d = ctx.s.drugs.find((x) => x.id === r.drug_id)!
        const value = ctx.s.drug_lots
          .filter((l) => l.drug_id === r.drug_id)
          .reduce((a, l) => a + l.qty_remaining * l.cost_price, 0)
        return { drug_id: r.drug_id, drug_name: d.name, strength: d.strength, on_hand: r.onHand, value, last_out: r.lastOut }
      })
      .sort((a, b) => b.value - a.value)
  }),

  route('get', '/reports/loss', 'reports.view', (ctx): LossResponse => {
    const { from, to } = range(ctx)
    const moves = ctx.s.stock_movements.filter((m) => {
      const d = m.created_at.slice(0, 10)
      return (m.type === 'expired' || m.type === 'damaged') && d >= from && d <= to
    })
    const cost = new Map(ctx.s.drug_lots.map((l) => [l.id, l.cost_price]))
    return {
      months: fillMonths(lossByMonth(moves, ctx.s.drug_lots), from, to, (month) => ({ month, expired: 0, damaged: 0 })),
      items: moves
        .reverse()
        .map((m) => ({ ...movementRow(ctx.s, m), value: Math.abs(m.qty) * (cost.get(m.lot_id) ?? 0) })),
    }
  }),

  route('get', '/reports/purchase-costs', 'reports.view', (ctx): PurchaseCostsResponse => {
    const drugId = Number(q(ctx, 'drug_id'))
    const points = ctx.s.drug_lots
      .filter((l) => l.drug_id === drugId)
      .map((l) => {
        const p = ctx.s.purchases.find((x) => x.id === l.purchase_id)!
        return {
          date: p.purchase_date,
          supplier_id: p.supplier_id,
          supplier_name: ctx.s.suppliers.find((x) => x.id === p.supplier_id)?.name ?? '',
          cost_price: l.cost_price,
          lot_no: l.lot_no,
        }
      })
      .sort((a, b) => a.date.localeCompare(b.date))
    const bySupplier = new Map<number, typeof points>()
    for (const p of points) bySupplier.set(p.supplier_id, [...(bySupplier.get(p.supplier_id) ?? []), p])
    return {
      points,
      suppliers: [...bySupplier.entries()].map(([supplier_id, ps]) => ({
        supplier_id,
        supplier_name: ps[0].supplier_name,
        avg_cost: Math.round(ps.reduce((a, p) => a + p.cost_price, 0) / ps.length),
        last_cost: ps[ps.length - 1].cost_price,
        count: ps.length,
      })),
    }
  }),

  route('get', '/dashboard', 'dashboard.view', (ctx): DashboardResponse => {
    const { s, today } = ctx
    const from = dayjs(today).subtract(5, 'month').startOf('month').format('YYYY-MM-DD')
    const profit = fillMonths(
      profitByMonth(s.prescription_items, s.drug_lots, inRange(s, from, today)),
      from,
      today,
      (month) => ({ month, revenue: 0, cost: 0, profit: 0 }),
    )
    const thisMonth = profit[profit.length - 1]
    const a = alerts(s, today)
    const money = ctx.permissions.includes('reports.view')
    return {
      today_prescriptions: s.prescriptions.filter((p) => p.created_at.startsWith(today)).length,
      pending: s.prescriptions.filter((p) => p.status === 'pending').length,
      near_expiry_lots: a.near.length,
      low_stock: a.low.length,
      revenue_this_month: money ? (thisMonth?.revenue ?? 0) : 0,
      profit_this_month: money ? (thisMonth?.profit ?? 0) : 0,
      profit_last_month: money ? (profit[profit.length - 2]?.profit ?? 0) : 0,
      profit_by_month: money ? profit : [],
      expiring: [...a.expired, ...a.near].slice(0, 6).map((l) => lotRow(s, l, today)),
    }
  }),

  route('get', '/stock/on-hand/:drugId', 'stock.read', ({ s, params }) => ({
    on_hand: onHand(s, Number(params.drugId)),
  })),
]
