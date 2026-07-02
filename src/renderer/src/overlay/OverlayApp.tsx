// Overlay state machine. One transparent window per display; when idle this
// renders null so the window stays fully invisible. All timing comes from the
// main process (payload + ticks) — local animation is CSS only.

import { useEffect, useRef, useState } from 'react'
import type { BreakMode, BreakShowPayload } from '../../../shared/types'
import BlinkEye, { PostureFigure } from './BlinkEye'
import BreakScreen from './BreakScreen'
import PreBreakPill from './PreBreakPill'
import { playStartChime, playEndChime } from './chime'

// Only rest/long breaks capture the mouse and chime; blink/posture stay ambient.
const isInteractive = (m: BreakMode): boolean => m === 'rest' || m === 'long'

interface BreakState {
  payload: BreakShowPayload
  leaving: boolean
  showId: number
}

interface PillState {
  mode: 'rest' | 'long'
  postponesLeft: number | null
  leaving: boolean
  showId: number
}

// On hide we play the exit animation, then unmount so nothing stale flashes on
// the next show. Main force-hides the window ~600ms (break) / ~400ms (pill)
// after the hide event; exits in overlay.css finish inside these budgets.
const BREAK_UNMOUNT_MS = 470
const PILL_UNMOUNT_MS = 270

export default function OverlayApp(): React.JSX.Element | null {
  const [brk, setBrk] = useState<BreakState | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [pill, setPill] = useState<PillState | null>(null)
  const [pillSeconds, setPillSeconds] = useState(0)

  // Mirrors of break state for use inside IPC handlers / effect cleanups.
  const brkRef = useRef<BreakState | null>(null)
  const interactiveBreakRef = useRef(false)
  const breakTimer = useRef<number | undefined>(undefined)
  const pillTimer = useRef<number | undefined>(undefined)
  const showCounter = useRef(0)

  useEffect(() => {
    const setBreakState = (next: BreakState | null): void => {
      brkRef.current = next
      interactiveBreakRef.current = next !== null && isInteractive(next.payload.mode)
      setBrk(next)
    }

    const offs = [
      window.api.onBreakShow((p) => {
        window.clearTimeout(breakTimer.current)
        window.clearTimeout(pillTimer.current)
        setPill(null) // a pill hands off straight into its break
        setSecondsLeft(p.durationSec)
        setBreakState({ payload: p, leaving: false, showId: ++showCounter.current })
        if (isInteractive(p.mode) && p.soundEnabled) playStartChime(p.soundVolume)
      }),

      window.api.onBreakTick((s) => setSecondsLeft(s)),

      window.api.onBreakHide(() => {
        const cur = brkRef.current
        if (!cur || cur.leaving) return
        if (isInteractive(cur.payload.mode) && cur.payload.soundEnabled)
          playEndChime(cur.payload.soundVolume)
        setBreakState({ ...cur, leaving: true })
        window.clearTimeout(breakTimer.current)
        breakTimer.current = window.setTimeout(() => setBreakState(null), BREAK_UNMOUNT_MS)
      }),

      window.api.onPreBreakShow((p) => {
        window.clearTimeout(pillTimer.current)
        setPillSeconds(p.inSec)
        setPill({
          mode: p.mode,
          postponesLeft: p.postponesLeft,
          leaving: false,
          showId: ++showCounter.current
        })
      }),

      window.api.onPreBreakTick((s) => setPillSeconds(s)),

      window.api.onPreBreakHide(() => {
        setPill((cur) => (cur && !cur.leaving ? { ...cur, leaving: true } : cur))
        window.clearTimeout(pillTimer.current)
        pillTimer.current = window.setTimeout(() => setPill(null), PILL_UNMOUNT_MS)
      })
    ]

    return () => {
      for (const off of offs) off()
      window.clearTimeout(breakTimer.current)
      window.clearTimeout(pillTimer.current)
    }
  }, [])

  const pillMounted = pill !== null && brk === null

  // Never leave the window mouse-captured because of the pill. Skip only when
  // an interactive (rest/long) break just took the window over — main made it
  // clickable and we must not turn click-through back on.
  useEffect(() => {
    if (!pillMounted) return undefined
    return () => {
      if (!interactiveBreakRef.current) window.api.setMouseThrough(true)
    }
  }, [pillMounted])

  if (!brk && !pill) return null

  return (
    <>
      {brk &&
        (brk.payload.mode === 'blink' ? (
          <BlinkEye key={brk.showId} leaving={brk.leaving} />
        ) : brk.payload.mode === 'posture' ? (
          <PostureFigure key={brk.showId} leaving={brk.leaving} />
        ) : (
          <BreakScreen
            key={brk.showId}
            payload={brk.payload}
            secondsLeft={secondsLeft}
            leaving={brk.leaving}
          />
        ))}
      {pillMounted && pill && (
        <PreBreakPill
          key={pill.showId}
          mode={pill.mode}
          seconds={pillSeconds}
          postponesLeft={pill.postponesLeft}
          leaving={pill.leaving}
        />
      )}
    </>
  )
}
