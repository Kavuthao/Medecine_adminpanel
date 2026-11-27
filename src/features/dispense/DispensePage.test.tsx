import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { createPrescription } from '@/mocks/services'
import { renderApp } from '@/test/render'

function newRx(drugIds: number[]) {
  return db.mutate((s) =>
    createPrescription(
      s,
      { patient_id: 1, items: drugIds.map((drug_id) => ({ drug_id, dose_qty: 1, times_per_day: 2, days: 3, meal_timing: 'after', note: '' })) },
      2,
      new Date().toISOString().slice(0, 19),
    ),
  )
}
const barcode = (id: number) => db.get().drugs.find((d) => d.id === id)!.barcode

describe('dispense screen', () => {
  it('confirms correct drugs, blocks wrong ones, then dispenses', async () => {
    const user = userEvent.setup()
    const rx = newRx([6, 1]) // Amoxil 500, Para 500
    await renderApp(`/dispense/${rx.id}`, 'pharma')
    const scan = await screen.findByLabelText('Scan drug barcode')
    const confirm = screen.getByRole('button', { name: 'Confirm dispense' })
    expect(confirm).toBeDisabled()
    expect(screen.getByText('0 of 2 scanned')).toBeInTheDocument()

    // wrong strength: Amoxil 250 instead of Amoxil 500
    await user.type(scan, `${barcode(7)}{Enter}`)
    const alert = await screen.findByRole('alertdialog')
    expect(alert).toHaveTextContent('Wrong strength')
    expect(alert).toHaveTextContent('Amoxil 500')
    expect(alert).toHaveTextContent('Amoxil 250')
    await user.click(screen.getByRole('button', { name: 'Understood, wrong drug removed' }))

    // wrong drug entirely
    await user.type(screen.getByLabelText('Scan drug barcode'), `${barcode(20)}{Enter}`)
    expect(await screen.findByRole('alertdialog')).toHaveTextContent('Wrong drug')
    await user.click(screen.getByRole('button', { name: 'Understood, wrong drug removed' }))

    await user.type(screen.getByLabelText('Scan drug barcode'), `${barcode(6)}{Enter}`)
    expect(await screen.findByText('1 of 2 scanned')).toBeInTheDocument()

    // same barcode again: notice, count unchanged
    await user.type(screen.getByLabelText('Scan drug barcode'), `${barcode(6)}{Enter}`)
    expect(await screen.findByText(/already scanned/)).toBeInTheDocument()
    expect(screen.getByText('1 of 2 scanned')).toBeInTheDocument()
    expect(confirm).toBeDisabled()

    // scanner fires while focus is elsewhere (on the page body)
    ;(document.activeElement as HTMLElement | null)?.blur()
    for (const ch of barcode(1)) fireEvent.keyDown(document.body, { key: ch })
    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(await screen.findByText('2 of 2 scanned')).toBeInTheDocument()

    expect(confirm).toBeEnabled()
    await user.click(confirm)
    expect(await screen.findByText('This prescription is dispensed')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Print labels' })).toBeInTheDocument()
    expect(db.get().prescriptions.find((p) => p.id === rx.id)!.status).toBe('dispensed')
  })
})
