import { utils, writeFile } from 'xlsx'
import { ALL_COLUMNS } from './parseDrugSheet'

export function downloadTemplate(categories: string[], units: string[]) {
  const wb = utils.book_new()
  const sample = [
    {
      barcode: '8850123456789',
      name: 'Para 500',
      generic_name: 'Paracetamol',
      strength: '500mg',
      category: categories[0] ?? '',
      unit: units[0] ?? '',
      sell_price: 500,
      min_stock: 100,
      lot_no: 'A2611001',
      expiry_date: '2028-06-30',
      cost_price: 300,
      qty: 500,
    },
  ]
  utils.book_append_sheet(wb, utils.json_to_sheet(sample, { header: [...ALL_COLUMNS] }), 'drugs')
  const n = Math.max(categories.length, units.length)
  const lists = Array.from({ length: n }, (_, i) => ({ category: categories[i] ?? '', unit: units[i] ?? '' }))
  utils.book_append_sheet(wb, utils.json_to_sheet(lists), 'lists')
  writeFile(wb, 'drug-import-template.xlsx')
}
