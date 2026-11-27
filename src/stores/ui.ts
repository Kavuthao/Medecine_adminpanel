import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export type Lang = 'lo' | 'en'
export type Theme = 'light' | 'dark'

type UiState = {
  lang: Lang
  theme: Theme
  sidebarOpen: boolean
  setLang: (l: Lang) => void
  setTheme: (t: Theme) => void
  setSidebarOpen: (o: boolean) => void
}

export const useUi = create<UiState>()(
  persist(
    (set) => ({
      lang: 'lo',
      theme: 'light',
      sidebarOpen: false,
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
      setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
    }),
    {
      name: 'clinic-ui',
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ lang: s.lang, theme: s.theme }),
    },
  ),
)
