import type { DrugLot } from '@/schemas'

export const lot = (o: Partial<DrugLot> & Pick<DrugLot, 'id'>): DrugLot => ({
  drug_id: 1,
  purchase_id: 1,
  lot_no: `L${o.id}`,
  expiry_date: '2027-12-31',
  cost_price: 1000,
  qty_received: 100,
  qty_remaining: 100,
  ...o,
})
