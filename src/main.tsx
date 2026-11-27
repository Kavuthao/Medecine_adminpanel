import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { Providers } from '@/app/Providers'
import { api } from '@/api/client'
import { routes } from '@/app/routes'
import './index.css'

async function enableMocks() {
  if (import.meta.env.VITE_USE_MOCK === 'false') return
  // fake API runs in-process (no service worker), so it works on any static host
  const { mockAdapter } = await import('@/mocks/inProcess')
  api.defaults.adapter = mockAdapter
}

const router = createBrowserRouter(routes)

enableMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <Providers>
        <RouterProvider router={router} />
      </Providers>
    </StrictMode>,
  )
})
