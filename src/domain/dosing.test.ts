import { calcTotalQty } from './dosing'

describe('calcTotalQty', () => {
  it('multiplies dose × times × days', () => expect(calcTotalQty(1, 3, 5)).toBe(15))
  it('rounds up fractional doses', () => expect(calcTotalQty(0.5, 3, 5)).toBe(8))
  it('handles float noise', () => expect(calcTotalQty(0.1, 3, 10)).toBe(3))
})
