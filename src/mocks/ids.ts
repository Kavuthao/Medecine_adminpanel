import type { DbState, TableName } from './db'

export function nextIdIn(s: DbState, table: TableName): number {
  const rows = s[table] as { id: number }[]
  return rows.reduce((m, r) => Math.max(m, r.id), 0) + 1
}
