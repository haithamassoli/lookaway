// The five settings panes. Each receives the live settings + a patch fn.

import { useEffect, useState } from 'react'
import type { Settings } from '../../../shared/types'
import { THEMES } from '../../../shared/themes'
import {
  Card,
  MutedNote,
  Row,
  Segmented,
  Stepper,
  TextField,
  Toggle,
  TryItButton
} from './controls'
import { EyeMark } from './icons'

export interface PaneProps {
  s: Settings
  update: (patch: Partial<Settings>) => void
}

const MIN = 60_000
const SEC = 1000
const toMin = (ms: number): number => Math.round(ms / MIN)
const toSec = (ms: number): number => Math.round(ms / SEC)

export function PaneHeader({ title, desc }: { title: string; desc: string }): React.JSX.Element {
  return (
    <header className="mb-4">
      <h1 className="text-[17px] font-semibold tracking-tight text-[#E9EBF1]">{title}</h1>
      <p className="mt-0.5 text-[12.5px] text-[#8A91A3]">{desc}</p>
    </header>
  )
}

/* ------------------------------------------------------------ screen breaks */

export function ScreenBreaksPane({ s, update }: PaneProps): React.JSX.Element {
  return (
    <>
      <PaneHeader title="Breaks" desc="Short pauses that give your eyes a rest." />
      <div className="flex flex-col gap-3">
        <Card
          title="Screen breaks"
          index={0}
          control={
            <>
              <TryItButton onClick={() => window.api.startBreak('rest')} />
              <Toggle
                label="Screen breaks"
                checked={s.restEnabled}
                onChange={(v) => update({ restEnabled: v })}
              />
            </>
          }
        >
          <Row label="Every">
            <Stepper
              label="screen break interval"
              value={toMin(s.restIntervalMs)}
              // Main clamps the interval to duration + 30s: disable − at the true floor.
              min={Math.round((s.restDurationMs + 30_000) / MIN)}
              max={360}
              unit="min"
              onChange={(v) => update({ restIntervalMs: v * MIN })}
            />
          </Row>
          <Row label="For">
            <Stepper
              label="screen break duration"
              value={toSec(s.restDurationMs)}
              min={5}
              max={600}
              step={5}
              unit="sec"
              onChange={(v) => update({ restDurationMs: v * SEC })}
            />
          </Row>
          <Row label="Message">
            <div className="w-64">
              <TextField
                label="Screen break message"
                value={s.restMessage}
                maxLength={256}
                onCommit={(v) => update({ restMessage: v })}
              />
            </div>
          </Row>
        </Card>

        <Card
          title="Long breaks"
          index={1}
          control={
            <>
              <TryItButton onClick={() => window.api.startBreak('long')} />
              <Toggle
                label="Long breaks"
                checked={s.longEnabled}
                onChange={(v) => update({ longEnabled: v })}
              />
            </>
          }
        >
          <Row label="Repeat">
            <Segmented
              label="long break schedule"
              value={s.longMode}
              options={[
                { value: 'interval', label: 'Every X min' },
                { value: 'after', label: 'After N breaks' }
              ]}
              onChange={(v) => update({ longMode: v })}
            />
          </Row>
          {s.longMode === 'interval' ? (
            <Row label="Every">
              <Stepper
                label="long break interval"
                value={toMin(s.longIntervalMs)}
                min={Math.max(5, Math.round((s.longDurationMs + 30_000) / MIN))}
                max={360}
                unit="min"
                onChange={(v) => update({ longIntervalMs: v * MIN })}
              />
            </Row>
          ) : (
            <>
              <Row label="Every">
                <Stepper
                  label="long break frequency"
                  value={s.longEveryBreaks}
                  min={1}
                  max={20}
                  unit="breaks"
                  onChange={(v) => update({ longEveryBreaks: v })}
                />
              </Row>
              <MutedNote>
                Every Nth screen break becomes a long break. Needs screen breaks on.
              </MutedNote>
            </>
          )}
          <Row label="For">
            <Stepper
              label="long break duration"
              value={toMin(s.longDurationMs)}
              min={1}
              max={30}
              unit="min"
              onChange={(v) => update({ longDurationMs: v * MIN })}
            />
          </Row>
          <Row label="Message">
            <div className="w-64">
              <TextField
                label="Long break message"
                value={s.longMessage}
                maxLength={256}
                onCommit={(v) => update({ longMessage: v })}
              />
            </div>
          </Row>
          <MutedNote>Time to stand up, stretch, and step away.</MutedNote>
        </Card>

        <Card title="Before a break" index={2}>
          <Row label="Heads-up" caption="A small countdown pill before the break starts.">
            <Stepper
              label="heads-up time"
              value={toSec(s.headsUpMs)}
              min={0}
              max={300}
              step={5}
              unit="sec"
              format={(v) => (v === 0 ? 'Off' : String(v))}
              onChange={(v) => update({ headsUpMs: v * SEC })}
            />
          </Row>
          <Row label="Postpone adds">
            <Stepper
              label="postpone amount"
              value={toMin(s.postponeMs)}
              min={1}
              max={60}
              unit="min"
              onChange={(v) => update({ postponeMs: v * MIN })}
            />
          </Row>
          <Row
            label="Postpone limit"
            caption="Max postpones before the buttons disappear until the next break."
          >
            <Stepper
              label="postpone limit"
              value={s.postponeLimit}
              min={0}
              max={10}
              unit="times"
              format={(v) => (v === 0 ? 'Off' : String(v))}
              onChange={(v) => update({ postponeLimit: v })}
            />
          </Row>
          <Row label="Strict mode" caption="Hides Skip and Postpone during breaks.">
            <Toggle
              label="Strict mode"
              checked={s.strictMode}
              onChange={(v) => update({ strictMode: v })}
            />
          </Row>
        </Card>
      </div>
    </>
  )
}

/* ----------------------------------------------------------------- wellness */

export function WellnessPane({ s, update }: PaneProps): React.JSX.Element {
  return (
    <>
      <PaneHeader title="Wellness" desc="Gentle on-screen nudges for your eyes and posture." />
      <div className="flex flex-col gap-3">
        <Card
          title="Blink reminder"
          index={0}
          control={
            <>
              <TryItButton onClick={() => window.api.startBreak('blink')} />
              <Toggle
                label="Blink reminder"
                checked={s.blinkEnabled}
                onChange={(v) => update({ blinkEnabled: v })}
              />
            </>
          }
        >
          <Row label="Every">
            <Stepper
              label="blink interval"
              value={toMin(s.blinkIntervalMs)}
              min={1}
              max={360}
              unit="min"
              onChange={(v) => update({ blinkIntervalMs: v * MIN })}
            />
          </Row>
          <Row label="Show for">
            <Stepper
              label="blink duration"
              value={toSec(s.blinkDurationMs)}
              min={1}
              max={60}
              unit="sec"
              onChange={(v) => update({ blinkDurationMs: v * SEC })}
            />
          </Row>
          <MutedNote>You blink about 60% less while staring at a screen.</MutedNote>
        </Card>

        <Card
          title="Posture reminder"
          index={1}
          control={
            <>
              <TryItButton onClick={() => window.api.startBreak('posture')} />
              <Toggle
                label="Posture reminder"
                checked={s.postureEnabled}
                onChange={(v) => update({ postureEnabled: v })}
              />
            </>
          }
        >
          <Row label="Every">
            <Stepper
              label="posture interval"
              value={toMin(s.postureIntervalMs)}
              min={1}
              max={360}
              unit="min"
              onChange={(v) => update({ postureIntervalMs: v * MIN })}
            />
          </Row>
          <Row label="Show for">
            <Stepper
              label="posture duration"
              value={toSec(s.postureDurationMs)}
              min={1}
              max={60}
              unit="sec"
              onChange={(v) => update({ postureDurationMs: v * SEC })}
            />
          </Row>
          <MutedNote>A gentle nudge to sit tall and drop your shoulders.</MutedNote>
        </Card>
      </div>
    </>
  )
}

/* --------------------------------------------------------------- appearance */

export function AppearancePane({ s, update }: PaneProps): React.JSX.Element {
  // Volume commits once per gesture: every settings write resets the break timers.
  const [dragVol, setDragVol] = useState<number | null>(null)
  const commitVol = (): void => {
    if (dragVol === null) return
    update({ soundVolume: dragVol / 100 })
    setDragVol(null)
  }

  return (
    <>
      <PaneHeader title="Appearance" desc="How the break screen looks and sounds." />
      <div className="flex flex-col gap-3">
        <Card title="Break screen" index={0}>
          <div
            role="group"
            aria-label="Break screen theme"
            className="grid grid-cols-3 gap-2.5 py-3"
          >
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={s.theme === t.id}
                className="theme-tile no-drag"
                onClick={() => update({ theme: t.id })}
              >
                <span
                  className="theme-swatch block"
                  style={{ backgroundImage: `linear-gradient(135deg, ${t.colors.join(', ')})` }}
                  aria-hidden="true"
                />
                <span className="mt-1.5 block text-center text-xs text-[#8A91A3]">{t.name}</span>
              </button>
            ))}
          </div>
        </Card>

        <Card title="Sound" index={1}>
          <Row label="Chime" caption="A soft chime at the start and end of breaks.">
            <Toggle
              label="Chime"
              checked={s.soundEnabled}
              onChange={(v) => update({ soundEnabled: v })}
            />
          </Row>
          <div
            className={`transition-opacity ${s.soundEnabled ? '' : 'pointer-events-none opacity-50'}`}
          >
            <Row label="Volume">
              <input
                type="range"
                className="no-drag"
                aria-label="Chime volume"
                min={0}
                max={100}
                step={5}
                disabled={!s.soundEnabled}
                value={dragVol ?? Math.round(s.soundVolume * 100)}
                onChange={(e) => setDragVol(e.target.valueAsNumber)}
                onPointerUp={commitVol}
                onKeyUp={commitVol}
                onBlur={commitVol}
              />
            </Row>
          </div>
        </Card>
      </div>
    </>
  )
}

/* ----------------------------------------------------------------- schedule */

export function SchedulePane({ s, update }: PaneProps): React.JSX.Element {
  return (
    <>
      <PaneHeader title="Schedule" desc="Keep reminders inside your working hours." />
      <div className="flex flex-col gap-3">
        <Card title="Work hours" index={0}>
          <Row label="Work hours only">
            <Toggle
              label="Work hours only"
              checked={s.scheduleEnabled}
              onChange={(v) => update({ scheduleEnabled: v })}
            />
          </Row>
          <div className={`reveal ${s.scheduleEnabled ? 'open' : ''}`}>
            <div>
              <div className="flex items-center gap-3 py-2.5">
                <label className="flex items-center gap-2 text-[13px] text-[#E9EBF1]">
                  <span className="text-xs text-[#8A91A3]">From</span>
                  <input
                    type="time"
                    className="no-drag"
                    aria-label="Work hours start"
                    value={s.scheduleStart}
                    onChange={(e) => {
                      if (e.target.value) update({ scheduleStart: e.target.value })
                    }}
                  />
                </label>
                <label className="flex items-center gap-2 text-[13px] text-[#E9EBF1]">
                  <span className="text-xs text-[#8A91A3]">To</span>
                  <input
                    type="time"
                    className="no-drag"
                    aria-label="Work hours end"
                    value={s.scheduleEnd}
                    onChange={(e) => {
                      if (e.target.value) update({ scheduleEnd: e.target.value })
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
          <MutedNote>
            Reminders pause outside these hours. Overnight ranges like 22:00 to 06:00 work.
          </MutedNote>
        </Card>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ general */

export function GeneralPane({ s, update }: PaneProps): React.JSX.Element {
  const [version, setVersion] = useState('')

  useEffect(() => {
    let active = true
    window.api.getVersion().then((v) => {
      if (active) setVersion(v)
    })
    return () => {
      active = false
    }
  }, [])

  return (
    <>
      <PaneHeader title="General" desc="Break behavior, shortcuts, startup, and app info." />
      <div className="flex flex-col gap-3">
        <Card title="Away from the screen" index={0}>
          <Row
            label="Reset after time away"
            caption="Timers restart when you come back to the computer."
          >
            <Stepper
              label="idle reset time"
              value={s.idleResetSeconds}
              min={15}
              max={3600}
              step={15}
              unit="sec"
              onChange={(v) => update({ idleResetSeconds: v })}
            />
          </Row>
        </Card>

        <Card title="Breaks & focus" index={1}>
          <Row
            label="Wait for a pause in typing"
            caption="Due breaks hold up to 45 seconds until you stop typing."
          >
            <Toggle
              label="Wait for a pause in typing"
              checked={s.waitWhileTyping}
              onChange={(v) => update({ waitWhileTyping: v })}
            />
          </Row>
          <Row
            label="Lock screen on long breaks"
            caption="Locks your Mac when a long break starts."
          >
            <Toggle
              label="Lock screen on long breaks"
              checked={s.autoLockOnLong}
              onChange={(v) => update({ autoLockOnLong: v })}
            />
          </Row>
        </Card>

        <Card
          title="Keyboard shortcuts"
          index={2}
          control={
            <Toggle
              label="Keyboard shortcuts"
              checked={s.shortcutsEnabled}
              onChange={(v) => update({ shortcutsEnabled: v })}
            />
          }
        >
          <Row label="Screen break now">
            <kbd>⌃⌥⌘B</kbd>
          </Row>
          <Row label="Long break now">
            <kbd>⌃⌥⌘L</kbd>
          </Row>
          <Row label="Pause / resume">
            <kbd>⌃⌥⌘P</kbd>
          </Row>
          <Row label="Skip next break">
            <kbd>⌃⌥⌘S</kbd>
          </Row>
          <MutedNote>During breaks, double-press Esc to skip.</MutedNote>
        </Card>

        <Card title="Startup" index={3}>
          <Row label="Start at login">
            <Toggle
              label="Start at login"
              checked={s.launchAtLogin}
              onChange={(v) => update({ launchAtLogin: v })}
            />
          </Row>
        </Card>

        <Card title="About" index={4}>
          <div className="flex items-center gap-3 py-3">
            <EyeMark size={28} />
            <div>
              <div className="text-[13px] font-medium text-[#E9EBF1]">
                EyeRest{' '}
                <span className="numeral ml-1 text-xs font-normal text-[#8A91A3]">
                  {version ? `v${version}` : ''}
                </span>
              </div>
              <div className="mt-0.5 text-xs text-[#8A91A3]">
                Local-only. No accounts, no tracking.
              </div>
            </div>
          </div>
        </Card>
      </div>
    </>
  )
}
