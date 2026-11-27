import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import type { AuthResponse } from '@/api/types'
import type { Permission, PublicUser } from '@/schemas'

type AuthState = {
  token: string | null
  user: PublicUser | null
  role_name: string
  permissions: Permission[]
  login: (r: AuthResponse) => void
  logout: () => void
  can: (p: Permission | Permission[]) => boolean
}

const safeStorage = createJSONStorage(() => {
  try {
    return localStorage
  } catch {
    const mem = new Map<string, string>()
    return {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    }
  }
})

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      role_name: '',
      permissions: [],
      login: (r) => set({ token: r.token, user: r.user, permissions: r.permissions, role_name: r.role_name }),
      logout: () => set({ token: null, user: null, permissions: [], role_name: '' }),
      can: (p) => {
        const list = Array.isArray(p) ? p : [p]
        return list.some((x) => get().permissions.includes(x))
      },
    }),
    { name: 'clinic-auth', storage: safeStorage },
  ),
)
