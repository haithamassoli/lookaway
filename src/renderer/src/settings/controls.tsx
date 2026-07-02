// Reusable dark controls: toggle, segmented, stepper, text field, rows, cards.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { IconMinus, IconPlay, IconPlus } from './icons'

/* ------------------------------------------------------------------ layout */

export function Card({
  title,
  control,
  index = 0,
  children
}: {
  title: string
  /** Rendered at the right edge of the card header (toggle, Try it…). */
  control?: ReactNode
  /** Stagger position for the entrance animation. */
  index?: number
  children?: ReactNode
}): React.JSX.Element {
  return (
    <section
      className="card-enter rounded-xl border border-white/7 bg-[#151823] px-4"
      style={{ '--stagger': `${index * 70}ms` } as React.CSSProperties}
    >
      <header className="flex h-11 items-center justify-between gap-3">
        <h2 className="eyebrow">{title}</h2>
        {control ? <div className="flex items-center gap-2.5">{control}</div> : null}
      </header>
      {children ? (
        <div className="divide-y divide-white/5 border-t border-white/5">{children}</div>
      ) : null}
    </section>
  )
}

export function Row({
  label,
  caption,
  children
}: {
  label: string
  caption?: string
  children?: ReactNode
}): React.JSX.Element {
  return (
    <div className="flex min-h-[42px] items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <div className="text-[13px] text-[#E9EBF1]">{label}</div>
        {caption ? (
          <div className="mt-0.5 text-xs leading-snug text-[#8A91A3]">{caption}</div>
        ) : null}
      </div>
      <div className="flex shrink-0 items-center">{children}</div>
    </div>
  )
}

/** A quiet explanatory line inside a card. */
export function MutedNote({ children }: { children: ReactNode }): React.JSX.Element {
  return <p className="py-2.5 text-xs leading-relaxed text-[#8A91A3]">{children}</p>
}

/* ------------------------------------------------------------------ toggle */

export function Toggle({
  checked,
  onChange,
  label
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="toggle no-drag"
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" aria-hidden="true" />
    </button>
  )
}

/* --------------------------------------------------------------- segmented */

export function Segmented<T extends string>({
  value,
  options,
  label,
  onChange
}: {
  value: T
  options: { value: T; label: string }[]
  label: string
  onChange: (v: T) => void
}): React.JSX.Element {
  return (
    <div className="segmented no-drag" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          className="segmented-btn"
          onClick={() => {
            if (o.value !== value) onChange(o.value)
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ----------------------------------------------------------------- stepper */

const clamp = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v))

function StepButton({
  dir,
  disabled,
  label,
  onStep
}: {
  dir: 1 | -1
  disabled: boolean
  label: string
  onStep: () => void
}): React.JSX.Element {
  const held = useRef(false)
  const delay = useRef<number | null>(null)
  const timer = useRef<number | null>(null)
  const fire = useRef(onStep)
  useEffect(() => {
    fire.current = onStep
  })

  const stop = (): void => {
    if (delay.current !== null) window.clearTimeout(delay.current)
    if (timer.current !== null) window.clearInterval(timer.current)
    delay.current = null
    timer.current = null
    // Let the trailing click event (if any) see the flag, then clear it.
    window.setTimeout(() => {
      held.current = false
    }, 0)
  }

  useEffect(() => stop, [])

  // A disabled button gets no pointerup, so a hold that reaches the bound
  // would otherwise leave the repeat timer running.
  useEffect(() => {
    if (disabled) stop()
  }, [disabled])

  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      className="stepper-btn"
      onPointerDown={(e) => {
        if (e.button !== 0) return
        delay.current = window.setTimeout(() => {
          held.current = true
          fire.current()
          timer.current = window.setInterval(() => fire.current(), 80)
        }, 420)
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={() => {
        if (held.current) return // the hold-repeat already stepped
        onStep()
      }}
    >
      {dir === 1 ? <IconPlus /> : <IconMinus />}
    </button>
  )
}

export function Stepper({
  value,
  min,
  max,
  step = 1,
  unit,
  label,
  format,
  onChange
}: {
  value: number
  min: number
  max: number
  step?: number
  /** Short unit suffix, e.g. "min" or "sec". */
  unit: string
  label: string
  /** Optional display override (e.g. 0 -> "Off"). */
  format?: (v: number) => string
  onChange: (v: number) => void
}): React.JSX.Element {
  const stepBy = (dir: 1 | -1): void => {
    const next = clamp(value + dir * step, min, max)
    if (next !== value) onChange(next)
  }
  const text = format ? format(value) : String(value)
  const showUnit = !format || /\d/.test(text)

  return (
    <div
      className="stepper no-drag"
      role="group"
      aria-label={label}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
          e.preventDefault()
          stepBy(1)
        } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
          e.preventDefault()
          stepBy(-1)
        }
      }}
    >
      <StepButton
        dir={-1}
        disabled={value <= min}
        label={`Decrease ${label}`}
        onStep={() => stepBy(-1)}
      />
      <div className="stepper-value" aria-live="polite">
        <span className="numeral text-[13px] font-medium">{text}</span>
        {showUnit ? <span className="text-[11px] text-[#8A91A3]">{unit}</span> : null}
      </div>
      <StepButton
        dir={1}
        disabled={value >= max}
        label={`Increase ${label}`}
        onStep={() => stepBy(1)}
      />
    </div>
  )
}

/* -------------------------------------------------------------- text field */

export function TextField({
  value,
  onCommit,
  maxLength,
  label
}: {
  value: string
  onCommit: (v: string) => void
  maxLength?: number
  label: string
}): React.JSX.Element {
  const [draft, setDraft] = useState(value)
  const [focused, setFocused] = useState(false)
  const committed = useRef(value)
  const debounce = useRef<number | null>(null)

  // Follow external changes unless the user is mid-edit. Re-runs on blur so a
  // coerced echo (e.g. cleared text -> default message) can't leave the field stale.
  useEffect(() => {
    if (!focused) {
      setDraft(value)
      committed.current = value
    }
  }, [value, focused])

  useEffect(
    () => () => {
      if (debounce.current !== null) window.clearTimeout(debounce.current)
    },
    []
  )

  const commit = (v: string): void => {
    if (debounce.current !== null) window.clearTimeout(debounce.current)
    debounce.current = null
    if (v !== committed.current) {
      committed.current = v
      onCommit(v)
    }
  }

  return (
    <input
      type="text"
      className="text-field no-drag"
      aria-label={label}
      value={draft}
      maxLength={maxLength}
      spellCheck={false}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const v = e.target.value
        setDraft(v)
        if (debounce.current !== null) window.clearTimeout(debounce.current)
        debounce.current = window.setTimeout(() => commit(v), 300)
      }}
      onBlur={(e) => {
        setFocused(false)
        commit(e.target.value)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget.value)
      }}
    />
  )
}

/* ------------------------------------------------------------- ghost button */

export function TryItButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <button type="button" className="ghost-btn no-drag" onClick={onClick}>
      <IconPlay />
      Try it
    </button>
  )
}
