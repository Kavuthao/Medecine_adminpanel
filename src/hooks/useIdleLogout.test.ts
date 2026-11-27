import { renderHook } from '@testing-library/react'
import { useIdleLogout } from './useIdleLogout'

describe('useIdleLogout', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('fires after 30 minutes without input', () => {
    const onIdle = vi.fn()
    renderHook(() => useIdleLogout(onIdle))
    vi.advanceTimersByTime(29 * 60_000)
    expect(onIdle).not.toHaveBeenCalled()
    vi.advanceTimersByTime(60_000)
    expect(onIdle).toHaveBeenCalledOnce()
  })

  it('resets on activity', () => {
    const onIdle = vi.fn()
    renderHook(() => useIdleLogout(onIdle))
    vi.advanceTimersByTime(20 * 60_000)
    window.dispatchEvent(new KeyboardEvent('keydown'))
    vi.advanceTimersByTime(20 * 60_000)
    expect(onIdle).not.toHaveBeenCalled()
  })
})
