import { screen, within } from '@testing-library/react'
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

  it('groups stock pages under one nav item with tabs and a receive action', async () => {
    await renderApp('/stock/reorder', 'admin')
    const nav = await screen.findByRole('navigation', { name: 'Stock' })
    expect(within(nav).getByRole('link', { name: 'Reorder' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(nav).getByRole('link', { name: 'Lots' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Stock' })[0]).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(screen.getByRole('link', { name: 'Receive stock' })).toHaveAttribute(
      'href',
      '/stock/receive',
    )
    expect(screen.queryByRole('link', { name: 'Movements', current: 'page' })).toBeNull()
  })

  it('shows no tab row when a role can open only one page of a group', async () => {
    await renderApp('/drugs', 'doctor')
    expect(await screen.findAllByRole('link', { name: 'Drugs' })).not.toHaveLength(0)
    expect(screen.queryByRole('navigation', { name: 'Drugs' })).toBeNull()
  })
})
