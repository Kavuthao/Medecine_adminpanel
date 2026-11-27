import { reorderSuggestion } from './reorder'

describe('reorderSuggestion', () => {
  it('computes usage, cover and suggested qty', () => {
    expect(
      reorderSuggestion({ onHand: 10, outLastNDays: 60, windowDays: 30, leadDays: 7, coverDays: 14 }),
    ).toEqual({ dailyUsage: 2, daysOfCover: 5, suggestedQty: 32 })
  })
  it('never suggests negative qty and reports infinite cover with no usage', () => {
    expect(
      reorderSuggestion({ onHand: 10, outLastNDays: 0, windowDays: 30, leadDays: 7, coverDays: 14 }),
    ).toEqual({ dailyUsage: 0, daysOfCover: Infinity, suggestedQty: 0 })
  })
})
