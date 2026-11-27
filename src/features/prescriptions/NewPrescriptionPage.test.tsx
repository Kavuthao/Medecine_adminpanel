import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

async function pick(user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement, text: string) {
  await user.click(trigger)
  await user.type(await screen.findByRole('combobox', { name: /search/i }), text)
  await user.click(await screen.findByRole('option', { name: new RegExp(text) }))
}

describe('new prescription', () => {
  it('blocks saving until dosing is complete, computes qty, then saves', async () => {
    const user = userEvent.setup()
    const before = db.get().prescriptions.length
    const { router } = await renderApp('/prescriptions/new', 'doctor')

    await user.click(await screen.findByRole('button', { name: 'Save prescription' }))
    expect(await screen.findByText('Complete the dosing for every item')).toBeInTheDocument()
    expect(db.get().prescriptions.length).toBe(before)

    const patient = db.get().patients[0].full_name
    await pick(user, screen.getByRole('button', { name: 'Patient' }), patient)
    await pick(user, screen.getByRole('button', { name: 'Drug 1' }), 'Para 500')

    const row = screen.getByRole('group', { name: 'Drug 1' })
    await user.type(within(row).getByLabelText('Dose'), '0.5')
    await user.type(within(row).getByLabelText('Times/day'), '3')
    await user.type(within(row).getByLabelText('Days'), '5')
    expect(within(row).getByTestId('total-qty')).toHaveTextContent('8')

    await user.click(screen.getByRole('button', { name: 'Save prescription' }))
    expect(await screen.findByText('Complete the dosing for every item')).toBeInTheDocument()
    expect(db.get().prescriptions.length).toBe(before)

    await user.click(within(row).getByRole('radio', { name: 'After meals' }))
    await user.click(screen.getByRole('button', { name: 'Save prescription' }))

    await vi.waitFor(() => expect(db.get().prescriptions.length).toBe(before + 1))
    const rx = db.get().prescriptions.at(-1)!
    await vi.waitFor(() => expect(router.state.location.pathname).toBe(`/prescriptions/${rx.id}`))
    expect(await screen.findByText(rx.prescription_no)).toBeInTheDocument()
  })
})
