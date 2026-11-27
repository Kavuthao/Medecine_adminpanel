import { create } from 'zustand'
import type { AuthResponse } from '@/api/types'
import { PERMISSIONS, type Permission, type PublicUser } from '@/schemas'

type AuthState = {
  token: string | null
  user: PublicUser | null
  role_name: string
  permissions: Permission[]
  login: (r: AuthResponse) => void
  logout: () => void
  can: (p: Permission | Permission[]) => boolean
}

/**
 * No login screen: the app always runs as the seeded Admin (user id 1).
 * Profile and permissions are refreshed from `/auth/me` in AppLayout.
 */
const ADMIN_SESSION = {
  token: 'mock.1',
  user: {
    id: 1,
    role_id: 1,
    username: 'admin',
    full_name: 'Admin',
    phone: '',
    is_active: true,
    created_at: '2026-01-01T00:00:00',
  } satisfies PublicUser,
  role_name: 'Admin',
  permissions: [...PERMISSIONS],
}

export const useAuth = create<AuthState>()((set, get) => ({
  ...ADMIN_SESSION,
  login: (r) => set({ token: r.token, user: r.user, permissions: r.permissions, role_name: r.role_name }),
  logout: () => set(ADMIN_SESSION),
  can: (p) => {
    const list = Array.isArray(p) ? p : [p]
    return list.some((x) => get().permissions.includes(x))
  },
}))
