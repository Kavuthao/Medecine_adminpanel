import { z } from 'zod'
import type { ScanResponse } from '@/api/types'
import {
  cancelPrescription,
  createPrescription,
  dispensePrescription,
  scanBarcode,
  ServiceError,
} from '../services'
import { prescriptionDetail, prescriptionRow } from '../views'
import { q, route, type Ctx } from './route'

const detailOr404 = (ctx: Ctx) => {
  const d = prescriptionDetail(ctx.s, Number(ctx.params.id))
  if (!d) throw new ServiceError(404, 'not_found', 'Prescription not found')
  return d
}

export const prescriptionHandlers = [
  route('get', '/prescriptions', ['prescriptions.read', 'dispense'], (ctx) => {
    const status = q(ctx, 'status')
    const term = q(ctx, 'q')?.toLowerCase()
    const patientId = q(ctx, 'patient_id')
    return [...ctx.s.prescriptions]
      .reverse()
      .filter((p) => (!status || p.status === status) && (!patientId || p.patient_id === Number(patientId)))
      .map((p) => prescriptionRow(ctx.s, p))
      .filter(
        (p) =>
          !term ||
          p.prescription_no.toLowerCase().includes(term) ||
          p.patient_name.toLowerCase().includes(term),
      )
  }),

  route('get', '/prescriptions/:id', ['prescriptions.read', 'dispense'], detailOr404),

  route('post', '/prescriptions', 'prescriptions.write', (ctx) => {
    const rx = createPrescription(ctx.s, ctx.body as never, ctx.user.id, ctx.now)
    return prescriptionRow(ctx.s, rx)
  }),

  route('post', '/prescriptions/:id/cancel', ['prescriptions.write', 'dispense'], (ctx) => {
    cancelPrescription(ctx.s, Number(ctx.params.id), ctx.user.id, ctx.now)
    return detailOr404(ctx)
  }),

  route('post', '/prescriptions/:id/scan', 'dispense', (ctx): ScanResponse => {
    const { barcode } = ctx.parse(z.object({ barcode: z.string().min(1) }))
    const r = scanBarcode(ctx.s, Number(ctx.params.id), barcode)
    const detail = detailOr404(ctx)
    const expected = r.item ? detail.items.find((i) => i.id === r.item!.id) : null
    return {
      result: r.result,
      scanned: r.scanned ? { id: r.scanned.id, name: r.scanned.name, strength: r.scanned.strength } : null,
      expected: expected
        ? { id: expected.drug_id, drug_name: expected.drug_name, strength: expected.strength }
        : null,
      detail,
    }
  }),

  route('post', '/prescriptions/:id/reset-scan', 'dispense', (ctx) => {
    const rx = ctx.s.prescriptions.find((p) => p.id === Number(ctx.params.id))
    if (!rx || rx.status !== 'pending') throw new ServiceError(409, 'not_pending', 'Not pending')
    for (const i of ctx.s.prescription_items.filter((x) => x.prescription_id === rx.id)) i.is_scanned = false
    return detailOr404(ctx)
  }),

  route('post', '/prescriptions/:id/dispense', 'dispense', (ctx) => {
    dispensePrescription(ctx.s, Number(ctx.params.id), ctx.user.id, ctx.now)
    return new Response(JSON.stringify(detailOr404(ctx)), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }),
]
