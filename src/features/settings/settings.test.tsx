import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

describe('backup', () => {
  it('rejects an invalid backup file and leaves data unchanged', async () => {
    const user = userEvent.setup()
    await renderApp('/settings/backup', 'admin')
    const drugs = db.get().drugs.length
    const file = new File(['{"hello": 1}'], 'bad.json', { type: 'application/json' })
    await user.upload(await screen.findByLabelText('Restore from file'), file)
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))
    expect(await screen.findByText('This file is not a valid backup')).toBeInTheDocument()
    expect(db.get().drugs.length).toBe(drugs)
  })

  it('rejects a non-JSON file', async () => {
    const user = userEvent.setup()
    await renderApp('/settings/backup', 'admin')
    await user.upload(await screen.findByLabelText('Restore from file'), new File(['not json'], 'x.json'))
    expect(await screen.findByText('This file is not a valid backup')).toBeInTheDocument()
  })
})

describe('activity log', () => {
  it('filters by record type', async () => {
    const user = userEvent.setup()
    await renderApp('/settings/activity', 'admin')
    expect((await screen.findAllByRole('cell', { name: 'Prescriptions' })).length).toBeGreaterThan(0)
    await user.click(screen.getByLabelText('Record'))
    await user.click(await screen.findByRole('option', { name: 'Lots' }))
    expect((await screen.findAllByRole('cell', { name: 'Lots' })).length).toBeGreaterThan(0)
    expect(screen.queryAllByRole('cell', { name: 'Prescriptions' })).toHaveLength(0)
  })
})

describe('clinic settings', () => {
  it('saves alert days', async () => {
    const user = userEvent.setup()
    await renderApp('/settings', 'admin')
    const input = await screen.findByLabelText('Warn before expiry (days)')
    await vi.waitFor(() => expect(input).toHaveValue(90))
    await user.clear(input)
    await user.type(input, '60')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() => expect(db.get().clinic_settings.expiry_alert_days).toBe(60))
  })
})
