import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAuth } from '@/stores/auth'
import { useUi } from '@/stores/ui'
import '@/i18n'

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: (n, e) => n < 1 && !(e as { response?: unknown }).response, refetchOnWindowFocus: false },
    },
  })
}

function ThemeSync() {
  const theme = useUi((s) => s.theme)
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark')
    document.documentElement.style.colorScheme = theme
  }, [theme])
  return null
}

/** Any logout (menu, idle, 401) drops cached data so the next user never sees it. */
function ClearOnLogout({ client }: { client: QueryClient }) {
  useEffect(
    () =>
      useAuth.subscribe((s, prev) => {
        if (prev.token && !s.token) client.clear()
      }),
    [client],
  )
  return null
}

export function Providers({ children, client }: { children: ReactNode; client?: QueryClient }) {
  const [qc] = useState(() => client ?? makeQueryClient())
  return (
    <QueryClientProvider client={qc}>
      <TooltipProvider delayDuration={300}>
        <ThemeSync />
        <ClearOnLogout client={qc} />
        {children}
        <Toaster position="top-right" />
      </TooltipProvider>
    </QueryClientProvider>
  )
}
