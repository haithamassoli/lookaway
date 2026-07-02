// The single 1 Hz tick engine. Pure logic: NO electron import. All side-effects
// flow through injected deps so this module is unit-testable in isolation.
import type {
  Settings,
  BreakShowPayload,
  BreakAction,
  BreakMode,
  PreBreakPayload
} from '../shared/types'

/** Format a millisecond duration as "m:ss", flooring seconds and clamping negatives. */
export function formatCountdown(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000))
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** 'HH:MM' -> minutes since midnight. */
function parseHM(hm: string): number {
  const [h, m] = hm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

/**
 * Is `nowMs` (epoch ms, interpreted in LOCAL time) inside the [start, end)
 * work-hours window? start > end spans midnight (22:00-06:00 means late-night
 * hours are IN). start === end is treated as an always-open window.
 */
export function inScheduleWindow(nowMs: number, start: string, end: string): boolean {
  const d = new Date(nowMs)
  const t = d.getHours() * 60 + d.getMinutes()
  const s = parseHM(start)
  const e = parseHM(end)
  if (s === e) return true
  if (s < e) return t >= s && t < e
  return t >= s || t < e
}

export interface SchedulerDeps {
  getSettings: () => Settings
  showBreak: (payload: BreakShowPayload) => void
  endBreak: () => void
  tickBreak: (secondsLeft: number) => void
  /** Show the pre-break countdown pill (bottom-center, mouse-through). */
  showPreBreak: (p: PreBreakPayload) => void
  tickPreBreak: (secondsLeft: number) => void
  hidePreBreak: () => void
  setTrayLabel: (label: string) => void
  /** Coarse "Next: …" menu line; the string changes at most ~once a minute. */
  setTrayInfo: (label: string) => void
  onPauseChange: (paused: boolean) => void
  getIdleSeconds: () => number
  /** Platform can lock the screen (macOS): rest/long payloads offer a Lock button. */
  canLock: boolean
  /** Clock override for tests; defaults to Date.now. */
  now?: () => number
}

export interface Scheduler {
  start: () => void
  stop: () => void
  /** Settings changed: push every next-fire time out and drop any pending pill. */
  reschedule: () => void
  /** End whatever is running and show this break immediately (tray / "Try it"). */
  startBreakNow: (mode: BreakMode) => void
  pauseFor: (ms: number) => void
  /** Pause with no deadline; only resume() clears it. */
  pauseUntilResumed: () => void
  resume: () => void
  isPaused: () => boolean
  /** 'skip'/'postpone' hit the active rest/long, else the pill's break, else the next rest/long. */
  onBreakAction: (action: BreakAction, overrideMs?: number) => void
  /** One 1 Hz step. Driven internally by start(); exposed for the self-check. */
  tick: () => void
}

interface PillTarget {
  mode: 'rest' | 'long'
  at: number
}

/** Coarse tray-menu line for the next rest/long break; '' when none. */
function trayInfoFor(cand: PillTarget | null, t: number): string {
  if (!cand) return ''
  const name = cand.mode === 'long' ? 'long break' : 'screen break'
  const min = Math.floor((cand.at - t) / 60_000)
  return min < 1 ? `Next: ${name} soon` : `Next: ${name} in ~${min} min`
}

export function createScheduler(deps: SchedulerDeps): Scheduler {
  const now = (): number => (deps.now ?? Date.now)()

  let nextBlinkAt = 0
  let nextPostureAt = 0
  let nextRestAt = 0
  let nextLongAt = 0
  /** Rest breaks begun since the last long break (longMode 'after'). */
  let restBreaksSinceLong = 0
  /** Postpones spent since the last rest/long break began. */
  let postponesUsed = 0
  /** When the wait-while-typing hold began; 0 = not holding. */
  let heldSince = 0
  /** 0 = not paused; Infinity = paused until resume(). */
  let pausedUntil = 0
  let activeMode: BreakMode | null = null
  let activeEndsAt = 0
  /** The occurrence the visible pill is counting down to; null = no pill. */
  let pill: PillTarget | null = null
  let handle: ReturnType<typeof setInterval> | null = null

  function intervalOf(mode: BreakMode, cfg: Settings): number {
    if (mode === 'blink') return cfg.blinkIntervalMs
    if (mode === 'posture') return cfg.postureIntervalMs
    if (mode === 'rest') return cfg.restIntervalMs
    return cfg.longIntervalMs
  }

  function durationOf(mode: BreakMode, cfg: Settings): number {
    if (mode === 'blink') return cfg.blinkDurationMs
    if (mode === 'posture') return cfg.postureDurationMs
    if (mode === 'rest') return cfg.restDurationMs
    return cfg.longDurationMs
  }

  function pushNext(mode: BreakMode, at: number): void {
    if (mode === 'blink') nextBlinkAt = at
    else if (mode === 'posture') nextPostureAt = at
    else if (mode === 'rest') nextRestAt = at
    else nextLongAt = at
  }

  function resetAllTimers(t: number, cfg: Settings): void {
    nextBlinkAt = t + cfg.blinkIntervalMs
    nextPostureAt = t + cfg.postureIntervalMs
    nextRestAt = t + cfg.restIntervalMs
    nextLongAt = t + cfg.longIntervalMs
    restBreaksSinceLong = 0
  }

  function cancelPill(): void {
    if (!pill) return
    pill = null
    deps.hidePreBreak()
  }

  /** What the rest slot fires as: in 'after' mode every Nth screen break is long. */
  function restSlotMode(cfg: Settings): 'rest' | 'long' {
    return cfg.longMode === 'after' &&
      cfg.longEnabled &&
      restBreaksSinceLong >= cfg.longEveryBreaks - 1
      ? 'long'
      : 'rest'
  }

  /** The rest/long occurrence the pill counts down to: soonest wins, long wins ties. */
  function nextWarnable(cfg: Settings): PillTarget | null {
    // 'after' mode: the long rides the rest slot and nextLongAt is ignored.
    if (cfg.longMode === 'after') {
      return cfg.restEnabled ? { mode: restSlotMode(cfg), at: nextRestAt } : null
    }
    let best: PillTarget | null = null
    if (cfg.longEnabled) best = { mode: 'long', at: nextLongAt }
    if (cfg.restEnabled && (!best || nextRestAt < best.at)) best = { mode: 'rest', at: nextRestAt }
    return best
  }

  function postponesLeft(cfg: Settings): number | null {
    return cfg.postponeLimit > 0 ? Math.max(0, cfg.postponeLimit - postponesUsed) : null
  }

  function payloadFor(mode: BreakMode, cfg: Settings): BreakShowPayload {
    return {
      mode,
      durationSec: Math.round(durationOf(mode, cfg) / 1000),
      message:
        mode === 'rest'
          ? cfg.restMessage
          : mode === 'long'
            ? cfg.longMessage
            : mode === 'posture'
              ? 'Sit tall and relax your shoulders.'
              : '',
      theme: cfg.theme,
      soundEnabled: cfg.soundEnabled,
      soundVolume: cfg.soundVolume,
      strict: cfg.strictMode,
      canLock: deps.canLock && (mode === 'rest' || mode === 'long'),
      postponesLeft: postponesLeft(cfg)
    }
  }

  function endActiveBreak(): void {
    activeMode = null
    activeEndsAt = 0
    deps.endBreak()
  }

  /** Shared by scheduled fires and startBreakNow. */
  function beginBreak(mode: BreakMode, t: number, cfg: Settings): void {
    cancelPill()
    if (activeMode) endActiveBreak()
    heldSince = 0
    if (mode === 'rest') restBreaksSinceLong++
    activeMode = mode
    const end = t + durationOf(mode, cfg)
    activeEndsAt = end
    deps.showBreak(payloadFor(mode, cfg))
    if (mode === 'long') {
      // A long break covers rest, blink & posture: reset them (and the counter)
      // too, and never let a covered timer fire the tick the long ends.
      resetAllTimers(t, cfg)
      nextBlinkAt = Math.max(nextBlinkAt, end + 10_000)
      nextPostureAt = Math.max(nextPostureAt, end + 10_000)
      nextRestAt = Math.max(nextRestAt, end + 10_000)
      nextLongAt = Math.max(nextLongAt, end + 10_000)
    } else {
      pushNext(mode, t + intervalOf(mode, cfg))
      // A rest break covers blink & posture as well: an overdue nudge must not
      // fire the tick the rest ends. Same for a long due mid-rest.
      if (mode === 'rest') {
        nextBlinkAt = Math.max(nextBlinkAt, t + cfg.blinkIntervalMs, end + 10_000)
        nextPostureAt = Math.max(nextPostureAt, t + cfg.postureIntervalMs, end + 10_000)
        nextLongAt = Math.max(nextLongAt, end + 10_000)
      }
      // The two nudges never run back-to-back: cover each past the other's end.
      if (mode === 'blink') nextPostureAt = Math.max(nextPostureAt, end + 20_000)
      if (mode === 'posture') nextBlinkAt = Math.max(nextBlinkAt, end + 20_000)
    }
  }

  function tick(): void {
    const cfg = deps.getSettings()
    const t = now()

    // 1. Active break countdown. Runs before the pause/off-hours gates so a
    //    manually started break always ticks down and ends.
    if (activeMode) {
      const left = Math.ceil((activeEndsAt - t) / 1000)
      if (left <= 0) {
        // The postpone budget spans two COMPLETED breaks: it renews here, not at start.
        if (activeMode === 'rest' || activeMode === 'long') postponesUsed = 0
        endActiveBreak()
      } else if (activeMode !== 'blink' && activeMode !== 'posture') deps.tickBreak(left)
    }

    // 2. Idle reset: the user walked away; don't let breaks pile up. A fresh
    //    cycle renews the postpone budget too.
    if (!activeMode && deps.getIdleSeconds() >= cfg.idleResetSeconds) {
      resetAllTimers(t, cfg)
      postponesUsed = 0
      cancelPill()
    }

    // 3. Paused.
    if (pausedUntil > t) {
      deps.setTrayLabel('Paused')
      deps.setTrayInfo('')
      return
    }
    if (pausedUntil > 0) {
      // A pauseFor() deadline just elapsed.
      pausedUntil = 0
      resetAllTimers(t, cfg)
      deps.onPauseChange(false)
    }

    // 4. Work-hours schedule: outside the window keep pushing everything forward.
    if (cfg.scheduleEnabled && !inScheduleWindow(t, cfg.scheduleStart, cfg.scheduleEnd)) {
      resetAllTimers(t, cfg)
      cancelPill()
      deps.setTrayLabel('Off hours')
      deps.setTrayInfo('')
      return
    }

    if (!activeMode) {
      // 5. Pre-break pill lifecycle.
      if (cfg.headsUpMs <= 0) {
        cancelPill()
      } else {
        const cand = nextWarnable(cfg)
        // The occurrence the pill was counting to no longer exists -> drop it.
        if (pill && (!cand || cand.mode !== pill.mode || cand.at !== pill.at)) cancelPill()
        if (!pill && cand) {
          const d = cand.at - t
          if (d > 0 && d <= cfg.headsUpMs) {
            pill = cand
            deps.showPreBreak({
              mode: cand.mode,
              inSec: Math.ceil(d / 1000),
              postponesLeft: postponesLeft(cfg)
            })
          }
        } else if (pill) {
          const d = pill.at - t
          if (d > 0) deps.tickPreBreak(Math.ceil(d / 1000))
          // d <= 0: the break fires below this same tick and hides the pill.
        }
      }

      // 6. Pick the due break: long > rest > blink > posture. In 'after' mode
      //    the long rides the rest slot; nextLongAt is ignored entirely.
      let due: BreakMode | null = null
      if (cfg.longMode !== 'after' && cfg.longEnabled && t >= nextLongAt) {
        due = 'long'
      } else if (cfg.restEnabled && t >= nextRestAt) {
        due = restSlotMode(cfg)
      } else if (cfg.blinkEnabled && t >= nextBlinkAt && !pill) {
        // Never nudge when the pill is up or a rest/long break is imminent.
        // Blink wins a same-tick collision; beginBreak covers posture past its end.
        const cand = nextWarnable(cfg)
        if (!cand || cand.at - t > cfg.blinkDurationMs + cfg.headsUpMs) due = 'blink'
      } else if (cfg.postureEnabled && t >= nextPostureAt && !pill) {
        const cand = nextWarnable(cfg)
        if (!cand || cand.at - t > cfg.postureDurationMs + cfg.headsUpMs) due = 'posture'
      }

      if (due) {
        // Wait-while-typing: hold a due break until 2 s without input, at most
        // 45 s. The occurrence stays put; the pill (if any) shows "starting soon".
        if (
          cfg.waitWhileTyping &&
          deps.getIdleSeconds() < 2 &&
          (heldSince === 0 || t - heldSince < 45_000)
        ) {
          if (heldSince === 0) heldSince = t
          if (pill) deps.tickPreBreak(0)
        } else {
          beginBreak(due, t, cfg) // clears heldSince
        }
      } else {
        heldSince = 0
      }
    }

    // 7. Tray countdown + coarse "Next: …" line for the next rest/long break.
    const cand = nextWarnable(cfg)
    deps.setTrayLabel(cand ? formatCountdown(cand.at - t) : 'Off')
    deps.setTrayInfo(trayInfoFor(cand, t))
  }

  function start(): void {
    if (handle) return
    resetAllTimers(now(), deps.getSettings())
    handle = setInterval(tick, 1000)
  }

  function stop(): void {
    if (handle) {
      clearInterval(handle)
      handle = null
    }
  }

  function reschedule(): void {
    resetAllTimers(now(), deps.getSettings())
    cancelPill()
  }

  function startBreakNow(mode: BreakMode): void {
    beginBreak(mode, now(), deps.getSettings())
  }

  function enterPause(): void {
    cancelPill()
    if (activeMode) endActiveBreak()
    deps.setTrayLabel('Paused')
    deps.onPauseChange(true)
  }

  function pauseFor(ms: number): void {
    pausedUntil = now() + ms
    enterPause()
  }

  function pauseUntilResumed(): void {
    pausedUntil = Number.POSITIVE_INFINITY
    enterPause()
  }

  function resume(): void {
    pausedUntil = 0
    resetAllTimers(now(), deps.getSettings())
    deps.onPauseChange(false)
  }

  function isPaused(): boolean {
    return pausedUntil > now()
  }

  function onBreakAction(action: BreakAction, overrideMs?: number): void {
    const cfg = deps.getSettings()
    const t = now()

    if (action === 'done') {
      if (activeMode) {
        if (activeMode === 'rest' || activeMode === 'long') postponesUsed = 0
        endActiveBreak()
      }
      return
    }

    if (action === 'start-now') {
      if (pill) beginBreak(pill.mode, t, cfg)
      return
    }

    // 'lock' is handled in the electron shell and never routed here.
    if (action === 'lock') return

    if (action === 'postpone' && cfg.postponeLimit > 0 && postponesUsed >= cfg.postponeLimit) {
      return
    }

    // skip / postpone: the active rest/long wins, else the pill's break, else
    // the next upcoming rest/long (tray "Skip next break"). A running blink or
    // posture nudge is never the target — skipping "the next break" during a
    // 6s nudge must not end the nudge instead of the rest/long the user meant.
    const interactive =
      activeMode && activeMode !== 'blink' && activeMode !== 'posture' ? activeMode : null
    // Strict mode hides Skip/Postpone on the overlay; the ⌃⌥⌘S global shortcut
    // must not bypass it for the active break either.
    if (interactive && cfg.strictMode) return
    const target: BreakMode | null = interactive ?? pill?.mode ?? nextWarnable(cfg)?.mode ?? null
    if (!target) return
    // Postpone pushes the postponed OCCURRENCE, not "now": postponing from the
    // pill must never pull the break closer than doing nothing would.
    const base = interactive ? t : Math.max(t, pill?.at ?? nextWarnable(cfg)?.at ?? t)
    if (interactive) endActiveBreak()
    cancelPill()
    if (action === 'postpone') postponesUsed++
    // In 'after' mode a long fires from the rest slot: push that slot instead.
    const slot = cfg.longMode === 'after' && target === 'long' ? 'rest' : target
    pushNext(
      slot,
      action === 'skip' ? t + intervalOf(slot, cfg) : base + (overrideMs ?? cfg.postponeMs)
    )
  }

  return {
    start,
    stop,
    reschedule,
    startBreakNow,
    pauseFor,
    pauseUntilResumed,
    resume,
    isPaused,
    onBreakAction,
    tick
  }
}
