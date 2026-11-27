import { http, HttpResponse } from 'msw'
import {
  ChangePasswordInputSchema,
  LoginInputSchema,
  ProfileInputSchema,
  UserCreateInputSchema,
  UserUpdateInputSchema,
  RoleInputSchema,
} from '@/schemas'
import type { AuthResponse, UserRow } from '@/api/types'
import { db } from '../db'
import { nextIdIn } from '../ids'
import { logActivity, ServiceError } from '../services'
import { publicUser } from '../views'
import { API, fail, nowIso, permissionsOf, route } from './route'

export const hashPassword = (pw: string) => `plain:${pw}`

function authResponse(userId: number): AuthResponse {
  const s = db.get()
  const user = s.users.find((u) => u.id === userId)!
  return {
    token: `mock.${user.id}`,
    user: publicUser(user),
    permissions: permissionsOf(s, user),
    role_name: s.roles.find((r) => r.id === user.role_id)?.name ?? '',
  }
}

const userRow = (id: number): UserRow => {
  const s = db.get()
  const u = s.users.find((x) => x.id === id)!
  return { ...publicUser(u), role_name: s.roles.find((r) => r.id === u.role_id)?.name ?? '' }
}

function tempPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789'
  return Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join('')
}

export const authHandlers = [
  http.post(`${API}/auth/login`, async ({ request }) => {
    const parsed = LoginInputSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(400, 'Validation failed', { code: 'validation' })
    const { username, password } = parsed.data
    const result = db.mutate((s) => {
      const user = s.users.find((u) => u.username.toLowerCase() === username.toLowerCase())
      if (!user || user.password_hash !== hashPassword(password)) return 'bad' as const
      if (!user.is_active) return 'inactive' as const
      logActivity(s, user.id, 'login', 'users', user.id, null, nowIso())
      return user.id
    })
    if (result === 'bad') return fail(401, 'Invalid username or password', { code: 'bad_credentials' })
    if (result === 'inactive') return fail(401, 'Account disabled', { code: 'inactive' })
    return HttpResponse.json(authResponse(result))
  }),

  route('get', '/auth/me', null, ({ user }) => authResponse(user.id)),

  route('post', '/auth/logout', null, ({ s, user, now }) => {
    logActivity(s, user.id, 'logout', 'users', user.id, null, now)
    return { ok: true }
  }),

  route('post', '/auth/change-password', null, (ctx) => {
    const input = ctx.parse(ChangePasswordInputSchema)
    if (ctx.user.password_hash !== hashPassword(input.current))
      throw new ServiceError(400, 'wrong_password', 'Current password is incorrect', { field: 'current' })
    ctx.user.password_hash = hashPassword(input.next)
    logActivity(ctx.s, ctx.user.id, 'change_password', 'users', ctx.user.id, null, ctx.now)
    return HttpResponse.json({ ok: true })
  }),

  route('put', '/auth/profile', null, (ctx) => {
    const input = ctx.parse(ProfileInputSchema)
    const before = { full_name: ctx.user.full_name, phone: ctx.user.phone }
    Object.assign(ctx.user, input)
    logActivity(ctx.s, ctx.user.id, 'update', 'users', ctx.user.id, { before, after: input }, ctx.now)
    return authResponse(ctx.user.id)
  }),

  // Users
  route('get', '/users', 'users.manage', ({ s }) => s.users.map((u) => userRow(u.id))),

  route('post', '/users', 'users.manage', (ctx) => {
    const { password, ...input } = ctx.parse(UserCreateInputSchema)
    if (!ctx.s.roles.some((r) => r.id === input.role_id))
      throw new ServiceError(400, 'role_not_found', 'Role not found', { field: 'role_id' })
    if (ctx.s.users.some((u) => u.username.toLowerCase() === input.username.toLowerCase()))
      throw new ServiceError(409, 'duplicate_username', 'Username already exists', { field: 'username' })
    const user = {
      id: nextIdIn(ctx.s, 'users'),
      ...input,
      password_hash: hashPassword(password),
      created_at: ctx.now,
    }
    ctx.s.users.push(user)
    logActivity(ctx.s, ctx.user.id, 'create', 'users', user.id, { after: publicUser(user) }, ctx.now)
    return userRow(user.id)
  }),

  route('put', '/users/:id', 'users.manage', (ctx) => {
    const input = ctx.parse(UserUpdateInputSchema)
    const user = ctx.s.users.find((u) => u.id === Number(ctx.params.id))
    if (!user) throw new ServiceError(404, 'not_found', 'User not found')
    if (ctx.s.users.some((u) => u.id !== user.id && u.username.toLowerCase() === input.username.toLowerCase()))
      throw new ServiceError(409, 'duplicate_username', 'Username already exists', { field: 'username' })
    if (user.id === ctx.user.id && !input.is_active)
      throw new ServiceError(409, 'self_deactivate', 'You cannot deactivate your own account')
    const role = ctx.s.roles.find((r) => r.id === input.role_id)
    if (!role) throw new ServiceError(400, 'role_not_found', 'Role not found', { field: 'role_id' })
    if (user.id === ctx.user.id && !role.permissions.includes('users.manage'))
      throw new ServiceError(409, 'self_lockout', 'You cannot remove your own user-management access')
    const before = publicUser(user)
    Object.assign(user, input)
    logActivity(ctx.s, ctx.user.id, 'update', 'users', user.id, { before, after: publicUser(user) }, ctx.now)
    return userRow(user.id)
  }),

  route('post', '/users/:id/reset-password', 'users.manage', (ctx) => {
    const user = ctx.s.users.find((u) => u.id === Number(ctx.params.id))
    if (!user) throw new ServiceError(404, 'not_found', 'User not found')
    const temp_password = tempPassword()
    user.password_hash = hashPassword(temp_password)
    logActivity(ctx.s, ctx.user.id, 'reset_password', 'users', user.id, null, ctx.now)
    return HttpResponse.json({ temp_password })
  }),

  // Roles
  route('get', '/roles', null, ({ s }) => s.roles),

  route('post', '/roles', 'users.manage', (ctx) => {
    const input = ctx.parse(RoleInputSchema)
    const role = { id: nextIdIn(ctx.s, 'roles'), ...input }
    ctx.s.roles.push(role)
    logActivity(ctx.s, ctx.user.id, 'create', 'roles', role.id, { after: role }, ctx.now)
    return role
  }),

  route('put', '/roles/:id', 'users.manage', (ctx) => {
    const input = ctx.parse(RoleInputSchema)
    const role = ctx.s.roles.find((r) => r.id === Number(ctx.params.id))
    if (!role) throw new ServiceError(404, 'not_found', 'Role not found')
    if (role.id === ctx.user.role_id && !input.permissions.includes('users.manage'))
      throw new ServiceError(409, 'admin_lockout', 'You cannot remove user management from your own role')
    if (role.id === 1 && !input.permissions.includes('users.manage'))
      throw new ServiceError(409, 'admin_lockout', 'The Admin role must keep user management')
    const before = { ...role, permissions: [...role.permissions] }
    Object.assign(role, input)
    logActivity(ctx.s, ctx.user.id, 'update', 'roles', role.id, { before, after: role }, ctx.now)
    return role
  }),

  route('delete', '/roles/:id', 'users.manage', (ctx) => {
    const id = Number(ctx.params.id)
    if (ctx.s.users.some((u) => u.role_id === id))
      throw new ServiceError(409, 'in_use', 'Role is assigned to users')
    if (id === 1) throw new ServiceError(409, 'admin_lockout', 'The Admin role cannot be deleted')
    ctx.s.roles = ctx.s.roles.filter((r) => r.id !== id)
    logActivity(ctx.s, ctx.user.id, 'delete', 'roles', id, null, ctx.now)
    return { ok: true }
  }),
]
