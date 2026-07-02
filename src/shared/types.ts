// Shared, pure (no Electron) contracts used by main, preload, and renderer.
import { DEFAULT_THEME, isThemeId, type ThemeId } from './themes'

export interface Settings {
  blinkEnabled: boolean
  blinkIntervalMs: number
  blinkDurationMs: number
  /** Posture nudge: a click-through overlay like blink, on its own timer. */
  postureEnabled: boolean
  postureIntervalMs: number
  postureDurationMs: number
  restEnabled: boolean
  restIntervalMs: number
  restDurationMs: number
  restMessage: string
  longEnabled: boolean
  /** 'interval': own timer. 'after': every Nth screen break becomes a long break. */
  longMode: 'interval' | 'after'
  longIntervalMs: number
  longEveryBreaks: number
  longDurationMs: number
  longMessage: string
  /** Lead time before a rest/long break to show the pre-break countdown pill. 0 disables. */
  headsUpMs: number
  /** How far "Postpone" pushes the next rest break. */
  postponeMs: number
  /** Max postpones between two completed breaks; 0 = unlimited. */
  postponeLimit: number
  /** Idle this long (seconds) and the timers reset so breaks don't pile up. */
  idleResetSeconds: number
  /** Hide Skip/Postpone during rest & long breaks. */
  strictMode: boolean
  /** Hold a due break until a short pause in typing (up to 45 s). */
  waitWhileTyping: boolean
  /** Lock the screen when a long break starts (macOS). */
  autoLockOnLong: boolean
  /** Fixed global shortcuts: ⌃⌥⌘ B / L / P / S. */
  shortcutsEnabled: boolean
  /** Soft chime at the start and end of rest & long breaks. */
  soundEnabled: boolean
  /** Chime volume, 0..1. */
  soundVolume: number
  /** Break-overlay theme. */
  theme: ThemeId
  /** Only remind during work hours. */
  scheduleEnabled: boolean
  /** 'HH:MM' 24h local time. A start after the end spans midnight (e.g. 22:00–06:00). */
  scheduleStart: string
  scheduleEnd: string
  launchAtLogin: boolean
}

export const DEFAULTS: Settings = {
  blinkEnabled: true,
  blinkIntervalMs: 5 * 60 * 1000,
  blinkDurationMs: 6 * 1000,
  postureEnabled: false,
  postureIntervalMs: 30 * 60 * 1000,
  postureDurationMs: 8 * 1000,
  restEnabled: true,
  restIntervalMs: 20 * 60 * 1000,
  restDurationMs: 20 * 1000,
  restMessage: 'Look ~20 feet away and relax your eyes.',
  longEnabled: true,
  longMode: 'interval',
  longIntervalMs: 60 * 60 * 1000,
  longEveryBreaks: 3,
  longDurationMs: 5 * 60 * 1000,
  longMessage: 'Stand up, stretch, drink some water.',
  headsUpMs: 15 * 1000,
  postponeMs: 5 * 60 * 1000,
  postponeLimit: 0,
  idleResetSeconds: 120,
  strictMode: false,
  waitWhileTyping: true,
  autoLockOnLong: false,
  shortcutsEnabled: true,
  soundEnabled: true,
  soundVolume: 0.6,
  theme: DEFAULT_THEME,
  scheduleEnabled: false,
  scheduleStart: '09:00',
  scheduleEnd: '18:00',
  launchAtLogin: false
}

function clampNum(v: unknown, min: number, max: number, fallback: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback
  return Math.min(max, Math.max(min, n))
}

function clampTime(v: unknown, fallback: string): string {
  return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : fallback
}

const HOUR = 60 * 60 * 1000

function clampText(v: unknown, fallback: string): string {
  return typeof v === 'string' && v.trim() ? v.slice(0, 256) : fallback
}

/** Coerce arbitrary (e.g. hand-edited or partial) input into a valid Settings. */
export function clampSettings(s: Settings): Settings {
  const blinkDurationMs = clampNum(s.blinkDurationMs, 1_000, 60_000, DEFAULTS.blinkDurationMs)
  const postureDurationMs = clampNum(
    s.postureDurationMs,
    1_000,
    60_000,
    DEFAULTS.postureDurationMs
  )
  const restDurationMs = clampNum(s.restDurationMs, 5_000, 10 * 60 * 1000, DEFAULTS.restDurationMs)
  const longDurationMs = clampNum(s.longDurationMs, 30_000, 30 * 60_000, DEFAULTS.longDurationMs)
  // An interval at or below its break's duration would chain breaks back-to-back
  // forever (inescapable with strict mode, since overlays cover the menu bar) —
  // force a breathing gap between the end of one break and the next.
  return {
    blinkEnabled: !!s.blinkEnabled,
    blinkIntervalMs: Math.max(
      clampNum(s.blinkIntervalMs, 10_000, 6 * HOUR, DEFAULTS.blinkIntervalMs),
      blinkDurationMs + 10_000
    ),
    blinkDurationMs,
    postureEnabled: !!s.postureEnabled,
    postureIntervalMs: Math.max(
      clampNum(s.postureIntervalMs, 10_000, 6 * HOUR, DEFAULTS.postureIntervalMs),
      postureDurationMs + 10_000
    ),
    postureDurationMs,
    restEnabled: !!s.restEnabled,
    restIntervalMs: Math.max(
      clampNum(s.restIntervalMs, 60_000, 6 * HOUR, DEFAULTS.restIntervalMs),
      restDurationMs + 30_000
    ),
    restDurationMs,
    restMessage: clampText(s.restMessage, DEFAULTS.restMessage),
    longEnabled: !!s.longEnabled,
    longMode: s.longMode === 'after' ? 'after' : 'interval',
    longIntervalMs: Math.max(
      clampNum(s.longIntervalMs, 5 * 60_000, 6 * HOUR, DEFAULTS.longIntervalMs),
      longDurationMs + 30_000
    ),
    longEveryBreaks: Math.round(clampNum(s.longEveryBreaks, 1, 20, DEFAULTS.longEveryBreaks)),
    longDurationMs,
    longMessage: clampText(s.longMessage, DEFAULTS.longMessage),
    headsUpMs: clampNum(s.headsUpMs, 0, 5 * 60 * 1000, DEFAULTS.headsUpMs),
    postponeMs: clampNum(s.postponeMs, 30_000, HOUR, DEFAULTS.postponeMs),
    postponeLimit: Math.round(clampNum(s.postponeLimit, 0, 10, DEFAULTS.postponeLimit)),
    idleResetSeconds: clampNum(s.idleResetSeconds, 15, 3600, DEFAULTS.idleResetSeconds),
    strictMode: !!s.strictMode,
    waitWhileTyping: !!s.waitWhileTyping,
    autoLockOnLong: !!s.autoLockOnLong,
    shortcutsEnabled: !!s.shortcutsEnabled,
    soundEnabled: !!s.soundEnabled,
    soundVolume: clampNum(s.soundVolume, 0, 1, DEFAULTS.soundVolume),
    theme: isThemeId(s.theme) ? s.theme : DEFAULT_THEME,
    scheduleEnabled: !!s.scheduleEnabled,
    scheduleStart: clampTime(s.scheduleStart, DEFAULTS.scheduleStart),
    scheduleEnd: clampTime(s.scheduleEnd, DEFAULTS.scheduleEnd),
    launchAtLogin: !!s.launchAtLogin
  }
}

export type BreakMode = 'blink' | 'posture' | 'rest' | 'long'

export interface BreakShowPayload {
  mode: BreakMode
  durationSec: number
  message: string
  theme: ThemeId
  soundEnabled: boolean
  /** Chime volume, 0..1. */
  soundVolume: number
  /** Strict mode: the overlay hides Skip/Postpone. */
  strict: boolean
  /** Show a "Lock Screen" button (macOS, rest/long only). */
  canLock: boolean
  /** Postpones remaining before the limit kicks in; null = no limit. */
  postponesLeft: number | null
}

/** The bottom-center countdown pill shown before a rest/long break. */
export interface PreBreakPayload {
  mode: 'rest' | 'long'
  /** Seconds until the break; 0 = held for a pause in typing ("starting soon"). */
  inSec: number
  postponesLeft: number | null
}

export type BreakAction = 'skip' | 'postpone' | 'done' | 'start-now' | 'lock'
