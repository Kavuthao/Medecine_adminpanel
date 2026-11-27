import { useEffect, useRef } from 'react'

/**
 * USB barcode scanners act as keyboards: they type the code very fast and press Enter.
 * This captures such bursts anywhere on the page, except while the user types in a field.
 */
export function useScannerInput(onScan: (code: string) => void, { enabled = true, maxGapMs = 50, minLength = 4 } = {}) {
  const cb = useRef(onScan)
  useEffect(() => {
    cb.current = onScan
  }, [onScan])

  useEffect(() => {
    if (!enabled) return
    let buffer = ''
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target?.closest('input, textarea, select, [contenteditable=true], [role=dialog], [role=alertdialog]')) return
      const now = performance.now()
      if (now - last > maxGapMs) buffer = ''
      last = now
      if (e.key === 'Enter') {
        if (buffer.length >= minLength) {
          e.preventDefault()
          cb.current(buffer)
        }
        buffer = ''
        return
      }
      if (e.key.length === 1) buffer += e.key
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [enabled, maxGapMs, minLength])
}
