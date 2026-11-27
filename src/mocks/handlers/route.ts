import dayjs from 'dayjs'
import { delay, http, HttpResponse, type PathParams } from 'msw'
import { ZodError, type ZodType } from 'zod'
import type { Permission, UserRow } from '@/schemas'
import { db, type DbState } from '../db'
import { ServiceError } from '../services'

export const API = '*/api'

export type Ctx = {
  s: DbState
  user: UserRow
  permissions: Permission[]
  now: string
  today: string
  params: PathParams
  url: URL
  body: unknown
  parse: <T>(schema: ZodType<T>) => T
}

type Method = 'get' | 'post' | 'put' | 'delete'

export const nowIso = () => dayjs().format('YYYY-MM-DDTHH:mm:ss')

export function userFromAuth(header: string | null): UserRow | null {
  const m = header?.match(/^Bearer mock\.(\d+)$/)
  if (!m) return null
  const user = db.get().users.find((u) => u.id === Number(m[1]))
  return user && user.is_active ? user : null
}

export function permissionsOf(s: DbState, user: UserRow): Permission[] {
  return s.roles.find((r) => r.id === user.role_id)?.permissions ?? []
}

export function fail(status: number, message: string, extra: Record<string, unknown> = {}) {
  return HttpResponse.json({ message, ...extra }, { status })
}

function toResponse(e: unknown) {
  if (e instanceof ServiceError) return fail(e.status, e.message, { code: e.code, ...e.data })
  if (e instanceof ZodError)
    return fail(400, 'Validation failed', { code: 'validation', issues: e.issues })
  throw e
}

/**
 * Declares an authenticated route. `perm` null = any logged-in user; an array = any of them.
 * Handler return value is sent as JSON (201 for POST unless `status` set via HttpResponse).
 */
export function route(
  method: Method,
  path: string,
  perm: Permission | Permission[] | null,
  fn: (ctx: Ctx) => unknown,
) {
  return http[method](`${API}${path}`, async ({ request, params }) => {
    await delay(import.meta.env.MODE === 'test' ? 0 : 120)
    const user = userFromAuth(request.headers.get('Authorization'))
    if (!user) return fail(401, 'Unauthorized', { code: 'unauthorized' })
    const permissions = permissionsOf(db.get(), user)
    const needed = perm === null ? [] : Array.isArray(perm) ? perm : [perm]
    if (needed.length && !needed.some((p) => permissions.includes(p)))
      return fail(403, 'Forbidden', { code: 'forbidden' })

    let body: unknown = null
    if (method === 'post' || method === 'put') {
      const text = await request.text()
      try {
        body = text ? JSON.parse(text) : null
      } catch {
        return fail(400, 'Invalid JSON', { code: 'invalid_json' })
      }
    }
    const now = nowIso()
    const makeCtx = (s: DbState): Ctx => ({
      s,
      // resolve the user inside the state being mutated so edits to it are committed
      user: s.users.find((u) => u.id === user.id) ?? user,
      permissions,
      now,
      today: now.slice(0, 10),
      params,
      url: new URL(request.url),
      body,
      parse: (schema) => schema.parse(body),
    })
    try {
      const result = method === 'get' ? fn(makeCtx(db.get())) : db.mutate((draft) => fn(makeCtx(draft)))
      if (result instanceof Response) return result
      return HttpResponse.json(result as never, { status: method === 'post' ? 201 : 200 })
    } catch (e) {
      return toResponse(e)
    }
  })
}

export const num = (v: unknown) => Number(v)
export const q = (ctx: Ctx, key: string) => ctx.url.searchParams.get(key)
