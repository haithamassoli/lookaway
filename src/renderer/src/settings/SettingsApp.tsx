// EyeRest preferences — dark, sidebar-driven settings window (780x540).

import { useEffect, useRef, useState } from 'react'
import type { Settings } from '../../../shared/types'
import { EyeMark, IconBlink, IconClock, IconDrop, IconMonitor, IconSliders } from './icons'
import {
  AppearancePane,
  GeneralPane,
  ScreenBreaksPane,
  SchedulePane,
  WellnessPane,
  type PaneProps
} from './panes'

type PaneId = 'breaks' | 'wellness' | 'appearance' | 'schedule' | 'general'

const NAV: {
  id: PaneId
  label: string
  icon: (props: { size?: number }) => React.JSX.Element
  pane: (props: PaneProps) => React.JSX.Element
}[] = [
  { id: 'breaks', label: 'Breaks', icon: IconMonitor, pane: ScreenBreaksPane },
  { id: 'wellness', label: 'Wellness', icon: IconBlink, pane: WellnessPane },
  { id: 'appearance', label: 'Appearance', icon: IconDrop, pane: AppearancePane },
  { id: 'schedule', label: 'Schedule', icon: IconClock, pane: SchedulePane },
  { id: 'general', label: 'General', icon: IconSliders, pane: GeneralPane }
]

// Nav geometry for the sliding accent indicator: 34px items + 4px gap.
const NAV_STEP = 38
const NAV_INSET = (34 - 16) / 2

export default function SettingsApp(): React.JSX.Element {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [active, setActive] = useState<PaneId>('breaks')
  const [shown, setShown] = useState<PaneId>('breaks')
  const [exiting, setExiting] = useState(false)
  const switchTimer = useRef<number | null>(null)
  const scrollRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let alive = true
    window.api.getSettings().then((s) => {
      if (alive) setSettings(s)
    })
    return () => {
      alive = false
      if (switchTimer.current !== null) window.clearTimeout(switchTimer.current)
    }
  }, [])

  // Optimistic local state; the main process echoes back the clamped result.
  const update = (patch: Partial<Settings>): void => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))
    void window.api.setSettings(patch).then((next) => setSettings(next))
  }

  const switchTo = (id: PaneId): void => {
    if (id === active) return
    setActive(id)
    setExiting(true)
    if (switchTimer.current !== null) window.clearTimeout(switchTimer.current)
    switchTimer.current = window.setTimeout(() => {
      switchTimer.current = null
      setShown(id)
      setExiting(false)
      scrollRef.current?.scrollTo({ top: 0 })
    }, 110)
  }

  const activeIndex = NAV.findIndex((n) => n.id === active)
  const ShownPane = (NAV.find((n) => n.id === shown) ?? NAV[0]).pane

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#0D0F14] text-[#E9EBF1]">
      {/* ------------------------------------------------------------ sidebar */}
      <aside className="flex w-[190px] flex-none flex-col border-r border-white/7 bg-[#0A0C11]">
        {/* Traffic-light zone: draggable, nothing interactive lives here. */}
        <div className="drag-region h-12 flex-none" />

        <div className="drag-region flex items-center gap-2 px-4 pb-4">
          <EyeMark size={21} />
          <span className="text-[13px] font-semibold tracking-tight">EyeRest</span>
        </div>

        <nav className="no-drag relative flex flex-col gap-1 px-2.5" aria-label="Settings sections">
          <span
            className="nav-indicator"
            aria-hidden="true"
            style={{ transform: `translateY(${activeIndex * NAV_STEP + NAV_INSET}px)` }}
          />
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className="nav-item"
              aria-current={item.id === active}
              onClick={() => switchTo(item.id)}
            >
              <item.icon size={16} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="mt-auto px-4 pb-3 text-[11px] text-[#8A91A3]/70">
          Rest your eyes, gently.
        </div>
      </aside>

      {/* ------------------------------------------------------------ content */}
      <main className="relative min-w-0 flex-1">
        {/* hiddenInset title bar: the whole top strip drags, like any macOS window. */}
        <div className="drag-region absolute inset-x-0 top-0 z-10 h-7" aria-hidden="true" />
        <div ref={scrollRef} className="pane-scroll h-full px-6 pb-6 pt-7">
          {settings ? (
            <div key={shown} className={exiting ? 'pane-exit' : 'pane-enter'}>
              <ShownPane s={settings} update={update} />
            </div>
          ) : (
            <div className="flex h-full items-center justify-center text-[13px] text-[#8A91A3]">
              Loading…
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
