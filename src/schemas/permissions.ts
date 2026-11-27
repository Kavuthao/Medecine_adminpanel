export const PERMISSIONS = [
  'dashboard.view',
  'prescriptions.read',
  'prescriptions.write',
  'dispense',
  'patients.manage',
  'drugs.read',
  'drugs.manage',
  'stock.read',
  'stock.receive',
  'stock.adjust',
  'reports.view',
  'users.manage',
  'settings.manage',
  'logs.view',
  'backup.manage',
] as const

export type Permission = (typeof PERMISSIONS)[number]
