import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

describe('users & roles', () => {
  it('toggling a permission and saving persists it', async () => {
    const user = userEvent.setup()
    await renderApp('/roles', 'admin')
    const box = await screen.findByRole('checkbox', { name: 'ແພດ: Receive stock' })
    expect(box).not.toBeChecked()
    await user.click(box)
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await vi.waitFor(() =>
      expect(db.get().roles.find((r) => r.id === 2)!.permissions).toContain('stock.receive'),
    )
  })

  it('reset password shows a temporary password once', async () => {
    const user = userEvent.setup()
    await renderApp('/users', 'admin')
    const row = (await screen.findByText('ບົວພັນ ແສງອາລຸນ')).closest('tr')!
    await user.click(within(row).getByRole('button', { name: /Reset password/ }))
    await user.click(await screen.findByRole('button', { name: 'Confirm' }))
    const dialog = await screen.findByRole('dialog', { name: 'Temporary password' })
    const shown = within(dialog).getByTestId('temp-password').textContent!
    expect(db.get().users.find((u) => u.username === 'pharma')!.password_hash).toBe(`plain:${shown}`)
  })
})

describe('change password', () => {
  it('shows an error under current password when it is wrong', async () => {
    const user = userEvent.setup()
    await renderApp('/change-password', 'doctor')
    await user.type(await screen.findByLabelText('Current password'), 'nope')
    await user.type(screen.getByLabelText('New password'), 'newpass1')
    await user.type(screen.getByLabelText('Confirm new password'), 'newpass1')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Current password is incorrect')).toBeInTheDocument()
    expect(db.get().users.find((u) => u.username === 'doctor')!.password_hash).toBe('plain:doctor123')
  })
})
