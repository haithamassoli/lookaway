// Full-screen rest / long break: drifting theme gradient, blurred orbs, a
// breathing progress ring and glass actions. The clock belongs to the main
// process — this renders payload.durationSec and updates only from ticks.

import type { BreakShowPayload } from '../../../shared/types'
import { themeById } from '../../../shared/themes'

const R = 120
const CIRC = 2 * Math.PI * R

function formatSeconds(total: number): string {
  const s = Math.max(0, Math.floor(total))
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`
}

const glassBtn =
  'rounded-full border border-white/15 bg-white/10 px-6 py-2.5 text-[15px] font-medium text-white/90 backdrop-blur-md ' +
  'transition-all duration-200 ease-out hover:-translate-y-px hover:bg-white/20 active:scale-[0.97] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C8CF8]/70'

const ghostBtn =
  'rounded-full px-6 py-2.5 text-[15px] font-medium text-white/70 ' +
  'transition-all duration-200 ease-out hover:-translate-y-px hover:bg-white/10 hover:text-white/90 active:scale-[0.97] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C8CF8]/70'

interface Props {
  payload: BreakShowPayload
  secondsLeft: number
  leaving: boolean
}

export default function BreakScreen({ payload, secondsLeft, leaving }: Props): React.JSX.Element {
  const [c0, c1, c2, c3] = themeById(payload.theme).colors
  const duration = Math.max(1, payload.durationSec)
  const frac = Math.min(1, Math.max(0, secondsLeft / duration))
  const done = leaving || secondsLeft <= 0
  const ending = done || secondsLeft <= 3
  const isLong = payload.mode === 'long'

  return (
    <div
      className={`fixed inset-0 overflow-hidden text-center ${leaving ? 'bs-leave' : ''} ${
        ending ? 'bs-ending' : ''
      } ${done ? 'bs-done' : ''}`}
    >
      {/* Theme gradient, slowly drifting. */}
      <div
        className="bs-bg absolute inset-0"
        style={{ backgroundImage: `linear-gradient(135deg, ${c0}, ${c1}, ${c2}, ${c3})` }}
      />

      {/* Ambient orbs + vignette for text contrast. */}
      <div className="bs-amb absolute inset-0">
        <div
          className="bs-orb bs-orb-a"
          style={{ width: '55vw', top: '-18%', left: '-14%', background: c2, opacity: 0.38 }}
        />
        <div
          className="bs-orb bs-orb-b"
          style={{ width: '48vw', bottom: '-22%', right: '-12%', background: c3, opacity: 0.34 }}
        />
        <div
          className="bs-orb bs-orb-c"
          style={{ width: '40vw', top: '26%', right: '-6%', background: c1, opacity: 0.26 }}
        />
        <div className="bs-vignette absolute inset-0" />
      </div>

      {/* Gentle brighten during the final seconds. */}
      <div className="bs-glowup absolute inset-0" />

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-8">
        <p
          className="rise-item text-[11px] font-medium uppercase tracking-[0.08em] text-white/70"
          style={{ animationDelay: '150ms' }}
        >
          {isLong ? 'Long break' : 'Screen break'}
        </p>

        <h1
          className="rise-item mt-3 text-4xl font-light text-white/95"
          style={{ animationDelay: '225ms' }}
        >
          {isLong ? 'Time to step away' : 'Rest your eyes'}
        </h1>

        <p
          className="rise-item mt-3 max-w-xl text-lg font-light leading-relaxed text-white/80"
          style={{ animationDelay: '300ms' }}
        >
          {payload.message}
        </p>

        {/* Progress ring — sweeps continuously between 1s ticks. */}
        <div
          className="rise-item bs-ringwrap relative mt-12"
          style={{ animationDelay: '375ms', width: 260, height: 260 }}
        >
          <div className="bs-breathe absolute inset-0">
            <svg width="260" height="260" viewBox="0 0 260 260" aria-hidden="true">
              <defs>
                <linearGradient id="er-ring" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="rgba(255,255,255,0.95)" />
                  <stop offset="100%" stopColor="#7C8CF8" />
                </linearGradient>
              </defs>
              <circle
                cx="130"
                cy="130"
                r={R}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="6"
              />
              <circle
                cx="130"
                cy="130"
                r={R}
                fill="none"
                stroke="url(#er-ring)"
                strokeWidth="6"
                strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - frac)}
                transform="rotate(-90 130 130)"
                style={{ transition: 'stroke-dashoffset 1s linear' }}
              />
            </svg>

            <div className="absolute inset-0 grid place-items-center">
              <div className="relative grid place-items-center">
                <div
                  className={`ov-numeral text-[64px] font-extralight leading-none text-white transition-opacity duration-300 ${
                    done ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  {formatSeconds(secondsLeft)}
                </div>
                {/* Crossfades in as the break completes. */}
                <div
                  className={`absolute inset-0 grid place-items-center transition-opacity duration-300 ${
                    done ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  <svg width="56" height="56" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <path
                      className="bs-check"
                      d="M5 12.5l4.6 4.8L19 7.5"
                      stroke="rgba(255,255,255,0.95)"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div
          className="rise-item mt-12 flex h-11 items-center justify-center gap-3"
          style={{ animationDelay: '450ms' }}
        >
          {/* Locking is stricter than the break, not an escape — strict mode shows only Lock. */}
          {!payload.strict && (
            <>
              <button
                type="button"
                className={glassBtn}
                onClick={() => window.api.sendBreakAction('skip')}
              >
                Skip
              </button>
              {payload.postponesLeft !== 0 && (
                <button
                  type="button"
                  className={glassBtn}
                  onClick={() => window.api.sendBreakAction('postpone')}
                >
                  Postpone
                  {payload.postponesLeft !== null && (
                    <span className="text-white/55"> ({payload.postponesLeft})</span>
                  )}
                </button>
              )}
            </>
          )}
          {payload.canLock && (
            <button
              type="button"
              className={ghostBtn}
              onClick={() => window.api.sendBreakAction('lock')}
            >
              Lock Screen
            </button>
          )}
          {payload.strict && !payload.canLock && (
            <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-white/70">
              Strict mode
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
