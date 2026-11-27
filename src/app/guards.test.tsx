import { screen } from '@testing-library/react'
import { renderApp } from '@/test/render'

describe('route guards', () => {
  it('sends unauthenticated users to login', async () => {
    const { router } = await renderApp('/')
    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('shows a forbidden page for doctors on stock receive', async () => {
    await renderApp('/stock/receive', 'doctor')
    expect(await screen.findByText('You do not have access to this page')).toBeInTheDocument()
  })

  it('hides nav items the role cannot use', async () => {
    await renderApp('/prescriptions', 'doctor')
    expect(await screen.findAllByRole('link', { name: 'Prescriptions' })).not.toHaveLength(0)
    expect(screen.queryByRole('link', { name: 'Receive stock' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
  })
})
