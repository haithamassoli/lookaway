import type {
  Settings,
  BreakShowPayload,
  BreakAction,
  BreakMode,
  PreBreakPayload
} from '../shared/types'

export interface Api {
  getSettings: () => Promise<Settings>
  setSettings: (patch: Partial<Settings>) => Promise<Settings>
  getVersion: () => Promise<string>
  /** Start a break immediately (settings "Try it" buttons). */
  startBreak: (mode: BreakMode) => void
  sendBreakAction: (action: BreakAction) => void
  /** Overlay only: pass mouse events through the window (true) or capture them (false). */
  setMouseThrough: (through: boolean) => void
  /** Subscribe to "show this break". Returns an unsubscribe fn (all on* do). */
  onBreakShow: (cb: (p: BreakShowPayload) => void) => () => void
  /** Per-second countdown during a rest/long break. */
  onBreakTick: (cb: (secondsLeft: number) => void) => () => void
  /** The break is ending: play the exit animation; the window hides ~600ms later. */
  onBreakHide: (cb: () => void) => () => void
  /** The pre-break countdown pill should appear. */
  onPreBreakShow: (cb: (p: PreBreakPayload) => void) => () => void
  /** Per-second countdown while the pill is visible. */
  onPreBreakTick: (cb: (secondsLeft: number) => void) => () => void
  /** The pill is going away: play the exit animation; the window hides ~400ms later. */
  onPreBreakHide: (cb: () => void) => () => void
}

declare global {
  interface Window {
    api: Api
  }
}
