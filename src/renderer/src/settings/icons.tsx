// Hand-drawn inline SVG icons — 16px grid, 1.5 stroke, currentColor.

interface IconProps {
  size?: number
}

const strokeProps = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round'
} as const

/** The app mark: almond eye outline + iris dot, drawn in the accent. */
export function EyeMark({ size = 22 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="mark-eye">
      <path
        d="M2.5 12C5.6 7.4 8.8 5.2 12 5.2s6.4 2.2 9.5 6.8c-3.1 4.6-6.3 6.8-9.5 6.8S5.6 16.6 2.5 12Z"
        fill="none"
        stroke="var(--accent)"
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.1" fill="var(--accent)" className="mark-iris" />
      <circle cx="13.1" cy="10.9" r="0.9" fill="var(--bg)" opacity="0.9" />
    </svg>
  )
}

/** Screen breaks: a display on a stand. */
export function IconMonitor({ size = 16 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" {...strokeProps}>
      <rect x="1.75" y="2.75" width="12.5" height="8.5" rx="1.5" />
      <path d="M6 14h4M8 11.5V14" />
    </svg>
  )
}

/** Blink: a closed eye with lashes. */
export function IconBlink({ size = 16 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" {...strokeProps}>
      <path d="M2 6.5c1.7 2.1 3.7 3.1 6 3.1s4.3-1 6-3.1" />
      <path d="M4.1 9.2 3 10.9M8 9.9v2.1M11.9 9.2l1.1 1.7" />
    </svg>
  )
}

/** Appearance: a paint drop. */
export function IconDrop({ size = 16 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" {...strokeProps}>
      <path d="M8 1.9c2.5 3 4.2 5.3 4.2 7.5a4.2 4.2 0 1 1-8.4 0C3.8 7.2 5.5 4.9 8 1.9Z" />
      <path d="M8.1 11.9a2.2 2.2 0 0 1-2.2-2.3" opacity="0.7" />
    </svg>
  )
}

/** Schedule: a clock. */
export function IconClock({ size = 16 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" {...strokeProps}>
      <circle cx="8" cy="8" r="6.25" />
      <path d="M8 4.8V8l2.3 1.5" />
    </svg>
  )
}

/** General: slider rails with knobs. */
export function IconSliders({ size = 16 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" {...strokeProps}>
      <path d="M2 4.5h6.4M12.9 4.5H14M2 11.5h1.1M7.9 11.5H14" />
      <circle cx="10.5" cy="4.5" r="1.8" />
      <circle cx="5.5" cy="11.5" r="1.8" />
    </svg>
  )
}

/** Stepper minus. */
export function IconMinus({ size = 10 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" {...strokeProps}>
      <path d="M1.5 5h7" />
    </svg>
  )
}

/** Stepper plus. */
export function IconPlus({ size = 10 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true" {...strokeProps}>
      <path d="M1.5 5h7M5 1.5v7" />
    </svg>
  )
}

/** Try it: a small play triangle. */
export function IconPlay({ size = 9 }: IconProps): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 10 10" aria-hidden="true">
      <path d="M2.5 1.6v6.8L8.4 5 2.5 1.6Z" fill="currentColor" />
    </svg>
  )
}
