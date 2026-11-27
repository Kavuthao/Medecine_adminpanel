import { adminHandlers } from './admin'
import { authHandlers } from './auth'
import { crudHandlers } from './crud'
import { prescriptionHandlers } from './prescriptions'
import { reportHandlers } from './reports'
import { stockHandlers } from './stock'

export const handlers = [
  ...authHandlers,
  ...crudHandlers,
  ...stockHandlers,
  ...prescriptionHandlers,
  ...reportHandlers,
  ...adminHandlers,
]
