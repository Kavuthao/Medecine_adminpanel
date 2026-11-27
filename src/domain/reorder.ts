export type ReorderArgs = {
  onHand: number
  outLastNDays: number
  windowDays: number
  leadDays: number
  coverDays: number
}

export function reorderSuggestion({ onHand, outLastNDays, windowDays, leadDays, coverDays }: ReorderArgs) {
  const dailyUsage = Math.round((outLastNDays / windowDays) * 100) / 100
  const daysOfCover = dailyUsage === 0 ? Infinity : Math.floor(onHand / dailyUsage)
  const suggestedQty = Math.max(0, Math.ceil(dailyUsage * (leadDays + coverDays) - onHand))
  return { dailyUsage, daysOfCover, suggestedQty }
}
