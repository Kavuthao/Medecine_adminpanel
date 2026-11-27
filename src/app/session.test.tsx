import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useAuth } from '@/stores/auth'
import { renderApp } from '@/test/render'

describe('session handling', () => {
  it('clears cached data when the user is logged out (e.g. after a 401)', async () => {
    const { client } = await renderApp('/', 'admin')
    await screen.findByText('Waiting to dispense')
    expect(client.getQueryCache().getAll().length).toBeGreaterThan(0)
    useAuth.getState().logout()
    await vi.waitFor(() => expect(client.getQueryCache().getAll().filter((q) => q.state.data !== undefined)).toHaveLength(0))
  })

  it('refreshes my permissions after my role is edited', async () => {
    const user = userEvent.setup()
    await renderApp('/roles', 'admin')
    expect(await screen.findByRole('link', { name: 'Analytics' })).toBeInTheDocument()
    await user.click(await screen.findByRole('checkbox', { name: 'Admin: View analytics' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(screen.queryByRole('link', { name: 'Analytics' })).toBeNull())
  })
})
