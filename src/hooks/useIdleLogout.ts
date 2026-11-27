import { useEffect } from 'react'

const EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'wheel'] as const

/** Calls `onIdle` after `ms` without user input. */
export function useIdleLogout(onIdle: () => void, ms = 30 * 60_000, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    let timer = setTimeout(onIdle, ms)
    const reset = () => {
      clearTimeout(timer)
      timer = setTimeout(onIdle, ms)
    }
    for (const e of EVENTS) window.addEventListener(e, reset, { passive: true })
    return () => {
      clearTimeout(timer)
      for (const e of EVENTS) window.removeEventListener(e, reset)
    }
  }, [onIdle, ms, enabled])
}
