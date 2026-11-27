import { lotStatus } from './lots'

describe('lotStatus', () => {
  const today = '2026-11-27'
  it('near when within alert days', () => expect(lotStatus('2026-12-31', today, 90)).toBe('near'))
  it('ok when beyond alert days', () => expect(lotStatus('2027-06-01', today, 90)).toBe('ok'))
  it('expired when before today', () => expect(lotStatus('2026-11-01', today, 90)).toBe('expired'))
})
