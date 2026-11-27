import { screen } from '@testing-library/react'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

describe('dashboard', () => {
  it('shows the four stat figures and the expiring list', async () => {
    await renderApp('/', 'admin')
    const pending = db.get().prescriptions.filter((p) => p.status === 'pending').length
    expect(await screen.findByText('Waiting to dispense')).toBeInTheDocument()
    expect(screen.getByText('Prescriptions today')).toBeInTheDocument()
    expect(screen.getByText('Lots near expiry')).toBeInTheDocument()
    expect(screen.getByText('Drugs below minimum')).toBeInTheDocument()
    expect(screen.getByTestId('stat-pending')).toHaveTextContent(String(pending))
    expect(screen.getByRole('heading', { name: 'Handle first' })).toBeInTheDocument()
    expect((await screen.findAllByTestId('expiring-row')).length).toBeGreaterThan(0)
  })
})
