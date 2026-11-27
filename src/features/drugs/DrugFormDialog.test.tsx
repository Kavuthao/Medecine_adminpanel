import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '@/mocks/db'
import { renderApp } from '@/test/render'

describe('drug form', () => {
  it('shows required errors and the server duplicate-barcode error under the field', async () => {
    const user = userEvent.setup()
    await renderApp('/drugs', 'admin')
    await user.click(await screen.findByRole('button', { name: 'Add drug' }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findAllByText('Required')).not.toHaveLength(0)

    const existing = db.get().drugs[0].barcode
    await user.type(within(dialog).getByLabelText('Barcode'), existing)
    await user.type(within(dialog).getByLabelText('Brand name'), 'Test drug')
    await user.click(within(dialog).getByLabelText('Category'))
    await user.click(await screen.findByRole('option', { name: db.get().categories[0].name }))
    await user.click(within(dialog).getByLabelText('Unit'))
    await user.click(await screen.findByRole('option', { name: db.get().units[0].name }))
    await user.type(within(dialog).getByLabelText('Sell price/unit'), '1000')
    await user.type(within(dialog).getByLabelText('Minimum stock'), '10')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByText('This barcode already exists')).toBeInTheDocument()
  })
})
