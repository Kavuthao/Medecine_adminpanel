let ctx: AudioContext | null = null

/** Short feedback tone; silent where Web Audio is unavailable. */
export function beep(kind: 'ok' | 'error') {
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    ctx ??= new AC()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = kind === 'ok' ? 'sine' : 'square'
    o.frequency.value = kind === 'ok' ? 1046 : 220
    g.gain.value = kind === 'ok' ? 0.06 : 0.08
    o.connect(g).connect(ctx.destination)
    const dur = kind === 'ok' ? 0.09 : 0.35
    o.start()
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur)
    o.stop(ctx.currentTime + dur)
  } catch {
    // ignore
  }
}
