import { buildSeed } from '@/mocks/seed'
import type { DbState } from '@/mocks/db'

let cached: DbState | null = null
/** Seed is deterministic; build once per worker for speed. */
export function seedCache(): DbState {
  cached ??= buildSeed()
  return cached
}
