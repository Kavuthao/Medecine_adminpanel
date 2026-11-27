import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

async function pick(user: ReturnType<typeof userEvent.setup>, trigger: HTMLElement, text: string) {
  await user.click(trigger)
  await user.type(await screen.findByRole('combobox', { name: /search/i }), text)
  await user.click(await screen.findByRole('option', { name: new RegExp(text) }))
}

describe('receive stock', () => {
  it('computes the total and creates lots', async () => {
    const user = userEvent.setup()
    await renderApp('/stock/receive', 'pharma')
    await user.click(await screen.findByLabelText('Supplier'))
    await user.click(await screen.findByRole('option', { name: db.get().suppliers[0].name }))
    await user.type(screen.getByLabelText('Invoice no.'), 'INV-T1')

    const fill = async (n: number, drug: string, lot: string, cost: string, qty: string) => {
      const row = screen.getByRole('group', { name: `Lot ${n}` })
      await pick(user, within(row).getByRole('button', { name: `Drug ${n}` }), drug)
      await user.type(within(row).getByLabelText('Lot no.'), lot)
      await user.type(within(row).getByLabelText('Expiry'), '2028-05-31')
      await user.type(within(row).getByLabelText('Unit cost'), cost)
      await user.type(within(row).getByLabelText('Qty'), qty)
    }
    await fill(1, 'Para 500', 'T-001', '300', '100')
    await user.click(screen.getByRole('button', { name: 'Add lot' }))
    await fill(2, 'Cetrizin 10', 'T-002', '400', '50')

    expect(screen.getByTestId('purchase-total')).toHaveTextContent('50,000 ₭')
    await user.click(screen.getByRole('button', { name: 'Receive stock' }))
    await vi.waitFor(() => expect(db.get().drug_lots.some((l) => l.lot_no === 'T-002')).toBe(true))
    const p = db.get().purchases.at(-1)!
    expect(p.invoice_no).toBe('INV-T1')
    expect(p.total_cost).toBe(50000)
  })
})
