import { render } from '@testing-library/react'
import { QueryClient } from '@tanstack/react-query'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { loginRequest } from '@/api/hooks'
import { Providers } from '@/app/Providers'
import { routes } from '@/app/routes'
import { useAuth } from '@/stores/auth'
import { useUi } from '@/stores/ui'
import i18n from '@/i18n'

export async function loginStore(username: 'admin' | 'doctor' | 'pharma') {
  const res = await loginRequest({ username, password: `${username}123` })
  useAuth.getState().login(res)
  return res
}

/** Render the real app routes at `path`, optionally logged in. UI language forced to English. */
export async function renderApp(path: string, as?: 'admin' | 'doctor' | 'pharma') {
  useAuth.getState().logout()
  useUi.setState({ lang: 'en' })
  await i18n.changeLanguage('en')
  if (as) await loginStore(as)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const utils = render(
    <Providers client={client}>
      <RouterProvider router={router} />
    </Providers>,
  )
  return { ...utils, router, client }
}
