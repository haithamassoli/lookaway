// Bottom-center countdown pill before a rest/long break. The window is
// click-through while it shows; hovering the pill captures the mouse so its
// buttons work, leaving releases it. OverlayApp restores click-through when
// the pill unmounts.

interface Props {
  mode: 'rest' | 'long'
  /** 0 = held for a pause in typing ("starting soon"). */
  seconds: number
  postponesLeft: number | null
  leaving: boolean
}

const ghostBtn =
  'rounded-full px-2.5 py-1 text-xs font-medium text-white/75 transition-all duration-150 ease-out ' +
  'hover:bg-white/10 hover:text-white active:scale-95 ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C8CF8]/70'

export default function PreBreakPill({
  mode,
  seconds,
  postponesLeft,
  leaving
}: Props): React.JSX.Element {
  const label = mode === 'long' ? 'Long break' : 'Screen break'
  const s = Math.max(0, Math.floor(seconds))

  return (
    <div
      className={`pointer-events-none fixed inset-x-0 bottom-7 flex justify-center ${
        leaving ? 'pp-leave' : ''
      }`}
    >
      <div
        className={`pp-shell flex items-center gap-3 rounded-full border border-white/10 bg-[rgba(10,12,18,0.72)] py-2.5 pl-4 pr-3 shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl ${
          leaving ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
        onMouseEnter={() => window.api.setMouseThrough(false)}
        onMouseLeave={() => window.api.setMouseThrough(true)}
      >
        {/* Pulsing iris dot. */}
        <span className="relative flex size-2">
          <span className="pp-halo absolute inset-0 rounded-full bg-[#7C8CF8]" />
          <span className="pp-dot relative size-2 rounded-full bg-[#7C8CF8]" />
        </span>

        <span className="whitespace-nowrap text-[13px] text-white/85">
          {s === 0 ? (
            <>{label} starting soon…</>
          ) : (
            <>
              {label} in <span className="ov-numeral">{s}s</span>
            </>
          )}
        </span>

        <span className="h-4 w-px bg-white/15" aria-hidden="true" />

        <div className="flex items-center gap-1">
          <button
            type="button"
            className={ghostBtn}
            onClick={() => window.api.sendBreakAction('start-now')}
          >
            Start now
          </button>
          {postponesLeft !== 0 && (
            <button
              type="button"
              className={ghostBtn}
              onClick={() => window.api.sendBreakAction('postpone')}
            >
              Postpone
              {postponesLeft !== null && <span className="text-white/45"> ({postponesLeft})</span>}
            </button>
          )}
          <button
            type="button"
            className={ghostBtn}
            onClick={() => window.api.sendBreakAction('skip')}
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  )
}
