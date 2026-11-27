/**
 * Deterministic demo data relative to the real "today": ~4 months of purchases,
 * ~90 days of dispensed prescriptions, near-expiry and expired lots, write-offs.
 */
import dayjs from 'dayjs'
import type { Permission } from '@/schemas'
import { PERMISSIONS } from '@/schemas'
import type { DbState } from './db'
import { adjustStock, cancelPrescription, createPrescription, dispensePrescription, receivePurchase, scanBarcode } from './services'

function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const ROLE_PERMISSIONS: Record<'admin' | 'doctor' | 'dispenser', Permission[]> = {
  admin: [...PERMISSIONS],
  doctor: ['dashboard.view', 'prescriptions.read', 'prescriptions.write', 'patients.manage', 'drugs.read', 'stock.read'],
  dispenser: [
    'dashboard.view',
    'prescriptions.read',
    'dispense',
    'drugs.read',
    'stock.read',
    'stock.receive',
    'stock.adjust',
  ],
}

// [name, generic, strength, categoryIdx, unitIdx, sellPrice, baseCost, minStock, popularity]
const DRUGS: [string, string, string, number, number, number, number, number, number][] = [
  ['Para 500', 'Paracetamol', '500mg', 0, 0, 500, 300, 200, 10],
  ['Para 250 Syrup', 'Paracetamol', '250mg/5ml', 0, 3, 18000, 12000, 10, 4],
  ['Ibupro 400', 'Ibuprofen', '400mg', 0, 0, 1000, 600, 100, 6],
  ['Ibupro 200', 'Ibuprofen', '200mg', 0, 0, 700, 420, 60, 2],
  ['Diclo 50', 'Diclofenac', '50mg', 0, 0, 800, 450, 60, 3],
  ['Amoxil 500', 'Amoxicillin', '500mg', 1, 0, 1500, 900, 150, 8],
  ['Amoxil 250', 'Amoxicillin', '250mg', 1, 0, 1000, 600, 60, 3],
  ['Augmentin 625', 'Amoxicillin + Clavulanate', '625mg', 1, 0, 6000, 4200, 40, 3],
  ['Cipro 500', 'Ciprofloxacin', '500mg', 1, 0, 2500, 1600, 40, 3],
  ['Azithro 250', 'Azithromycin', '250mg', 1, 0, 5000, 3300, 30, 3],
  ['Metro 250', 'Metronidazole', '250mg', 1, 0, 700, 400, 50, 2],
  ['Cefixime 200', 'Cefixime', '200mg', 1, 0, 7000, 4800, 20, 1],
  ['Omepra 20', 'Omeprazole', '20mg', 2, 0, 1200, 700, 100, 7],
  ['Antacil', 'Aluminium hydroxide', '400mg', 2, 0, 600, 300, 60, 3],
  ['ORS', 'Oral rehydration salts', '20.5g', 2, 1, 3000, 1800, 30, 4],
  ['Loper 2', 'Loperamide', '2mg', 2, 0, 800, 450, 40, 2],
  ['Domper 10', 'Domperidone', '10mg', 2, 0, 900, 500, 40, 3],
  ['Buscopan 10', 'Hyoscine butylbromide', '10mg', 2, 0, 1500, 950, 30, 2],
  ['Cetrizin 10', 'Cetirizine', '10mg', 3, 0, 700, 380, 80, 6],
  ['Lorata 10', 'Loratadine', '10mg', 3, 0, 900, 500, 40, 2],
  ['CPM 4', 'Chlorpheniramine', '4mg', 3, 0, 300, 150, 60, 3],
  ['Pred 5', 'Prednisolone', '5mg', 3, 0, 500, 280, 40, 2],
  ['Vit C 500', 'Ascorbic acid', '500mg', 4, 0, 500, 250, 100, 5],
  ['B Complex', 'Vitamin B complex', '—', 4, 0, 400, 200, 100, 4],
  ['Ferrous', 'Ferrous sulfate', '200mg', 4, 0, 400, 220, 60, 2],
  ['Calcium D', 'Calcium + Vitamin D3', '600mg', 4, 0, 1500, 900, 40, 2],
  ['Zinc 20', 'Zinc sulfate', '20mg', 4, 0, 600, 320, 40, 2],
  ['Amlo 5', 'Amlodipine', '5mg', 5, 0, 800, 450, 90, 5],
  ['Amlo 10', 'Amlodipine', '10mg', 5, 0, 1200, 700, 40, 2],
  ['Enala 5', 'Enalapril', '5mg', 5, 0, 700, 400, 40, 2],
  ['Losar 50', 'Losartan', '50mg', 5, 0, 1500, 900, 40, 3],
  ['Metfor 500', 'Metformin', '500mg', 5, 0, 600, 330, 120, 5],
  ['Gliben 5', 'Glibenclamide', '5mg', 5, 0, 500, 270, 40, 1],
  ['Simva 20', 'Simvastatin', '20mg', 5, 0, 1200, 700, 40, 1],
  ['Aspirin 81', 'Aspirin', '81mg', 5, 0, 300, 150, 60, 2],
  ['Salbu Inhaler', 'Salbutamol', '100mcg', 3, 3, 45000, 32000, 5, 1],
  ['Betadine', 'Povidone-iodine', '10%', 0, 3, 25000, 17000, 6, 0],
  ['Fucidin Cream', 'Fusidic acid', '2%', 1, 4, 55000, 40000, 4, 0],
  ['Clotri Cream', 'Clotrimazole', '1%', 1, 4, 22000, 15000, 5, 0],
  ['Eye Chlor', 'Chloramphenicol eye drops', '0.5%', 1, 3, 15000, 9500, 6, 0],
  ['Mebenda 500', 'Mebendazole', '500mg', 1, 0, 3000, 1800, 20, 0],
]

const FIRST = ['ສົມຊາຍ', 'ບຸນມີ', 'ຄຳພອນ', 'ແສງເດືອນ', 'ວິໄລວັນ', 'ສຸກສະຫວັນ', 'ນ້ອຍ', 'ພອນສະຫວັນ', 'ທອງດີ', 'ມະນີວັນ', 'ສີສະຫວາດ', 'ບົວລາ', 'ອານຸສອນ', 'ດາລາວັນ', 'ໄຊຍະວົງ', 'ຈັນທະວີ', 'ແກ້ວມະນີ', 'ສົມພອນ', 'ວັນນະສອນ', 'ນາລີ', 'ພູວົງ', 'ຄຳແພງ', 'ສຸລິຍາ', 'ອຳພອນ', 'ທິບພະວັນ']
const LAST = ['ພົມມະຈັນ', 'ວົງສາ', 'ອິນທະວົງ', 'ສີສຸວັນ', 'ແກ້ວປະເສີດ', 'ຈັນທະລາ', 'ສີຫາລາດ', 'ພິລາວົງ', 'ໄຊຍະສານ', 'ຂັນທະວົງ', 'ສຸລິວົງ', 'ແສງອາລຸນ']

export function buildSeed(today: string = dayjs().format('YYYY-MM-DD')): DbState {
  const rand = mulberry32(20261127)
  const pick = <T,>(a: T[]) => a[Math.floor(rand() * a.length)]
  const int = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1))
  const day = (offset: number) => dayjs(today).add(offset, 'day')
  const at = (offset: number, hour = 9, min = 0) =>
    day(offset).hour(hour).minute(min).second(0).format('YYYY-MM-DDTHH:mm:ss')
  const created = at(-130)

  const s: DbState = {
    roles: [
      { id: 1, name: 'Admin', permissions: ROLE_PERMISSIONS.admin },
      { id: 2, name: 'ແພດ', permissions: ROLE_PERMISSIONS.doctor },
      { id: 3, name: 'ພະນັກງານຂາຍຢາ', permissions: ROLE_PERMISSIONS.dispenser },
    ],
    users: [
      { id: 1, role_id: 1, username: 'admin', password_hash: 'plain:admin123', full_name: 'ສຸລິຍາ ພິລາວົງ', phone: '020 5551 2340', is_active: true, created_at: created },
      { id: 2, role_id: 2, username: 'doctor', password_hash: 'plain:doctor123', full_name: 'ດຣ. ວິໄລພອນ ສີຫາລາດ', phone: '020 5562 8810', is_active: true, created_at: created },
      { id: 3, role_id: 3, username: 'pharma', password_hash: 'plain:pharma123', full_name: 'ບົວພັນ ແສງອາລຸນ', phone: '020 5590 4417', is_active: true, created_at: created },
    ],
    clinic_settings: {
      id: 1,
      clinic_name: 'ຄລີນິກ ສຸຂະພາບດີ',
      logo_url: '',
      address: 'ບ້ານໂພນທັນ, ເມືອງໄຊເສດຖາ, ນະຄອນຫຼວງວຽງຈັນ',
      phone: '021 412 588',
      expiry_alert_days: 90,
    },
    categories: [
      'ຢາແກ້ປວດ ແລະ ລົດໄຂ້',
      'ຢາຕ້ານເຊື້ອ',
      'ຢາລະບົບທາງເດີນອາຫານ',
      'ຢາແກ້ແພ້ ແລະ ທາງເດີນຫາຍໃຈ',
      'ວິຕາມິນ ແລະ ແຮ່ທາດ',
      'ຢາຫົວໃຈ, ຄວາມດັນ ແລະ ເບົາຫວານ',
    ].map((name, i) => ({ id: i + 1, name })),
    units: ['ເມັດ', 'ຊອງ', 'ແຜງ', 'ຂວດ', 'ຫຼອດ'].map((name, i) => ({ id: i + 1, name })),
    drugs: DRUGS.map(([name, generic_name, strength, c, u, sell_price, , min_stock], i) => ({
      id: i + 1,
      category_id: c + 1,
      unit_id: u + 1,
      barcode: `885${String(1000000000 + i * 7919).slice(0, 10)}`,
      name,
      generic_name,
      strength,
      sell_price,
      min_stock,
      is_active: true,
    })),
    suppliers: [
      { id: 1, name: 'ບໍລິສັດ ລາວ-ຟາມາ ຈຳກັດ', phone: '021 216 400', address: 'ຖະໜົນລ້ານຊ້າງ, ນະຄອນຫຼວງວຽງຈັນ' },
      { id: 2, name: 'ໂຮງງານຜະລິດຢາ ເລກທີ 3', phone: '021 312 775', address: 'ເມືອງສີສັດຕະນາກ, ນະຄອນຫຼວງວຽງຈັນ' },
      { id: 3, name: 'ຮ້ານຂາຍຍົກ ວຽງຈັນເມດ', phone: '020 2233 9901', address: 'ຕະຫຼາດເຊົ້າ, ນະຄອນຫຼວງວຽງຈັນ' },
    ],
    purchases: [],
    drug_lots: [],
    patients: [],
    prescriptions: [],
    prescription_items: [],
    stock_movements: [],
    activity_logs: [],
  }

  for (let i = 0; i < 25; i++) {
    s.patients.push({
      id: i + 1,
      full_name: `${FIRST[i]} ${pick(LAST)}`,
      gender: i % 3 === 0 ? 'F' : i % 2 ? 'M' : 'F',
      birth_year: int(1950, 2020),
      phone: `020 ${int(5000, 9999)} ${int(1000, 9999)}`,
    })
  }

  // Purchases: costs drift up ~2% each round (kip depreciation)
  const rounds = [-120, -95, -70, -45, -25, -8]
  let lotSeq = 1
  rounds.forEach((offset, r) => {
    const drugIdx = r === 0 ? DRUGS.map((_, i) => i) : DRUGS.map((_, i) => i).filter((i) => DRUGS[i][8] >= 3 || rand() < 0.25)
    const supplier_id = (r % 3) + 1
    const drift = 1 + r * 0.02 + (supplier_id === 3 ? 0.04 : 0)
    receivePurchase(
      s,
      {
        supplier_id,
        invoice_no: `INV-${day(offset).format('YYMM')}-${String(100 + r * 7).padStart(4, '0')}`,
        purchase_date: day(offset).format('YYYY-MM-DD'),
        lots: drugIdx.map((i) => {
          const [, , , , , , baseCost, minStock, pop] = DRUGS[i]
          const qty = r === 0 ? Math.max(minStock * 2, pop * 60, 20) : Math.max(minStock, pop * 45)
          let expiry = day(offset + int(360, 720))
          if (r === 0 && [4, 13, 22, 36, 39].includes(i)) expiry = day(int(25, 80)) // near expiry
          if (r === 0 && [10, 25, 38].includes(i)) expiry = day(-int(5, 20)) // already expired
          if (r === 0 && [4, 13, 22].includes(i)) return lotRow(i, expiry, baseCost, drift, qty * 3)
          return lotRow(i, expiry, baseCost, drift, qty)
        }),
      },
      3,
      at(offset, 10),
    )
    function lotRow(i: number, expiry: dayjs.Dayjs, baseCost: number, drift: number, qty: number) {
          return {
            drug_id: i + 1,
            lot_no: `${String.fromCharCode(65 + (i % 26))}${day(offset).format('YYMM')}${String(lotSeq++).padStart(3, '0')}`,
            expiry_date: expiry.format('YYYY-MM-DD'),
            cost_price: Math.round((baseCost * drift) / 10) * 10,
            qty_received: Math.round(qty),
          }
    }
  })

  // Prescriptions over the last 90 days
  const weighted = DRUGS.flatMap((d, i) => Array(d[8]).fill(i + 1) as number[])
  for (let offset = -90; offset <= 0; offset++) {
    const n = offset === 0 ? 5 : int(1, 3)
    for (let k = 0; k < n; k++) {
      const count = int(1, 3)
      const drugIds = [...new Set(Array.from({ length: count }, () => pick(weighted)))]
      const now = at(offset, int(8, 16), int(0, 59))
      const rx = createPrescription(
        s,
        {
          patient_id: int(1, 25),
          items: drugIds.map((drug_id) => {
            const unit = s.drugs[drug_id - 1].unit_id
            const isTablet = unit === 1
            return {
              drug_id,
              dose_qty: isTablet ? pick([1, 1, 1, 2, 0.5]) : 1,
              times_per_day: isTablet ? pick([1, 2, 3, 3]) : 1,
              days: isTablet ? pick([3, 5, 5, 7, 14, 30]) : 1,
              meal_timing: pick(['after', 'after', 'before', 'with', 'none'] as const),
              note: '',
            }
          }),
        },
        2,
        now,
      )
      const pending = offset === 0 && k >= 1
      if (pending) continue
      if (rand() < 0.03) {
        cancelPrescription(s, rx.id, 2, now)
        continue
      }
      for (const it of s.prescription_items.filter((i) => i.prescription_id === rx.id)) {
        const d = s.drugs.find((x) => x.id === it.drug_id)!
        scanBarcode(s, rx.id, d.barcode)
      }
      try {
        dispensePrescription(s, rx.id, 3, dayjs(now).add(int(5, 40), 'minute').format('YYYY-MM-DDTHH:mm:ss'))
      } catch {
        cancelPrescription(s, rx.id, 3, now)
      }
    }

    // Write-offs: one expired lot written off, some damage
    if (offset === -3) {
      const expired = s.drug_lots.find((l) => l.drug_id === 11 && l.expiry_date < today && l.qty_remaining > 0)
      if (expired)
        adjustStock(s, { lot_id: expired.id, type: 'expired', qty: expired.qty_remaining, reason: 'ໝົດອາຍຸ ສົ່ງທຳລາຍ' }, 1, at(-3, 17))
    }
    if ([-75, -40, -12].includes(offset)) {
      const l = s.drug_lots.find((x) => x.qty_remaining > 20 && x.drug_id === [1, 15, 6][[-75, -40, -12].indexOf(offset)])
      if (l) adjustStock(s, { lot_id: l.id, type: 'damaged', qty: int(3, 10), reason: 'ແຜງແຕກ / ຊອງຈີກ' }, 3, at(offset, 15))
    }
  }

  return s
}
