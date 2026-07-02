// Web Audio chimes — no asset files. The AudioContext is created lazily on the
// first play so an idle overlay costs nothing. Callers gate on soundEnabled.

let ctx: AudioContext | null = null

function getContext(): AudioContext | null {
  try {
    if (!ctx) ctx = new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return null
  }
}

/**
 * One overlay window exists per display and each receives the same events; only
 * the window on the primary display (always at 0,0 in Electron's coordinate
 * space) plays sound so chimes never double up on multi-display setups.
 */
function isPrimaryOverlay(): boolean {
  return window.screenX === 0 && window.screenY === 0
}

/** A single sine partial with a fast attack and an exponential decay. */
function tone(ac: AudioContext, freq: number, at: number, peak: number, durationSec: number): void {
  const osc = ac.createOscillator()
  const gain = ac.createGain()
  osc.type = 'sine'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + durationSec)
  osc.connect(gain)
  gain.connect(ac.destination)
  osc.start(at)
  osc.stop(at + durationSec + 0.05)
}

/** Soft two-note bell for the start of a rest/long break. Total under 1s. */
export function playStartChime(volume: number): void {
  // volume scales the gain envelopes; exponential ramps can't reach 0, so 0 = don't play.
  if (!isPrimaryOverlay() || volume <= 0) return
  const ac = getContext()
  if (!ac) return
  const t = ac.currentTime + 0.02
  tone(ac, 659.25, t, 0.12 * volume, 0.6) // E5
  tone(ac, 880, t + 0.18, 0.1 * volume, 0.72) // A5
}

/** Single, softer note when a rest/long break ends. */
export function playEndChime(volume: number): void {
  if (!isPrimaryOverlay() || volume <= 0) return
  const ac = getContext()
  if (!ac) return
  tone(ac, 659.25, ac.currentTime + 0.02, 0.06 * volume, 0.7)
}
