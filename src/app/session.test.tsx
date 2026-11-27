import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '@/test/render'

describe('session handling', () => {
  it('refreshes my permissions after my role is edited', async () => {
    const user = userEvent.setup()
    await renderApp('/roles', 'admin')
    expect(await screen.findByRole('link', { name: 'Analytics' })).toBeInTheDocument()
    await user.click(await screen.findByRole('checkbox', { name: 'Admin: View analytics' }))
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(screen.queryByRole('link', { name: 'Analytics' })).toBeNull())
  })
})
