// The blink and posture reminders: ambient vignettes with a blinking SVG eye /
// a straightening SVG figure. The window is click-through while these show, so
// nothing here relies on pointer events.

/** Open-lid almond. Must keep the same command structure as the keyframe paths
 *  in overlay.css (M, C, C, Z) so the CSS `d` animation interpolates. */
const OPEN_D = 'M 8 36 C 30 9 90 9 112 36 C 90 63 30 63 8 36 Z'

interface Props {
  leaving: boolean
}

export default function BlinkEye({ leaving }: Props): React.JSX.Element {
  return (
    <div className={`pointer-events-none fixed inset-0 ${leaving ? 'bo-leave' : ''}`}>
      {/* Flat black tint over the whole screen while the blink nudge shows. */}
      <div className="bo-dim absolute inset-0" />
      <div className="bo-vignette absolute inset-0" />

      <div className="absolute inset-0 flex items-center justify-center">
        <div className="bo-stage flex flex-col items-center">
          <div className="relative">
            {/* Soft accent glow behind the eye. */}
            <div
              className="bo-glow absolute"
              style={{ left: '50%', top: '50%', marginLeft: -170, marginTop: -120 }}
            />

            <svg
              width="210"
              height="126"
              viewBox="0 0 120 72"
              className="relative"
              aria-hidden="true"
              style={{ filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.35))' }}
            >
              <defs>
                <radialGradient id="er-iris" cx="50%" cy="42%" r="62%">
                  <stop offset="0%" stopColor="#96A2FB" />
                  <stop offset="38%" stopColor="#7C8CF8" />
                  <stop offset="74%" stopColor="#4FD1C5" />
                  <stop offset="100%" stopColor="#0C1B22" />
                </radialGradient>
                <clipPath id="er-eyeclip">
                  {/* Morphs in sync with the visible lids. */}
                  <path className="bo-lid" d={OPEN_D} />
                </clipPath>
              </defs>

              {/* Faint dark fill so the eye reads over any content behind it. */}
              <path className="bo-lid" d={OPEN_D} fill="rgba(10,12,18,0.55)" />

              <g clipPath="url(#er-eyeclip)">
                {/* Iris drifts a few px so the eye feels alive. */}
                <g className="bo-iris">
                  <circle cx="60" cy="36" r="18" fill="url(#er-iris)" />
                  <circle cx="60" cy="36" r="7.5" fill="#070910" />
                  <circle cx="54.5" cy="29.5" r="2.6" fill="#ffffff" opacity="0.9" />
                </g>
              </g>

              {/* Almond outline on top of the iris. */}
              <path
                className="bo-lid"
                d={OPEN_D}
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="2.5"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            </svg>
          </div>

          <div
            className="bo-word mt-6 text-[15px] font-light text-white/90"
            style={{
              letterSpacing: '0.34em',
              marginRight: '-0.34em',
              textShadow: '0 1px 16px rgba(0,0,0,0.65)'
            }}
          >
            Blink
          </div>
        </div>
      </div>
    </div>
  )
}

/** Upright spine, also the reduced-motion pose. Must keep the same command
 *  structure as the keyframe paths in overlay.css (M, C) so the CSS `d`
 *  animation interpolates. */
const UPRIGHT_D = 'M 88 152 C 88 122 80 88 74 56'

/** The posture nudge: same ambient treatment, a seated profile that sits tall. */
export function PostureFigure({ leaving }: Props): React.JSX.Element {
  return (
    <div className={`pointer-events-none fixed inset-0 ${leaving ? 'bo-leave' : ''}`}>
      <div className="bo-vignette absolute inset-0" />

      <div className="absolute inset-0 flex items-center justify-center">
        <div className="bo-stage flex flex-col items-center">
          <div className="relative">
            {/* Soft indigo glow behind the figure. */}
            <div
              className="bo-glow absolute"
              style={{ left: '50%', top: '50%', marginLeft: -170, marginTop: -120 }}
            />

            <svg
              width="150"
              height="180"
              viewBox="0 0 150 180"
              className="relative"
              aria-hidden="true"
              style={{ filter: 'drop-shadow(0 4px 18px rgba(0,0,0,0.35))' }}
            >
              {/* Static thigh so the profile reads as seated. */}
              <path
                d="M 88 152 L 46 158"
                fill="none"
                stroke="rgba(255,255,255,0.5)"
                strokeWidth="5"
                strokeLinecap="round"
              />

              {/* Spine slouches and straightens; the head rises in sync. */}
              <path
                className="po-spine"
                d={UPRIGHT_D}
                fill="none"
                stroke="rgba(255,255,255,0.9)"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <g className="po-head">
                <circle
                  cx="72"
                  cy="38"
                  r="15"
                  fill="rgba(10,12,18,0.55)"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth="2.5"
                />
              </g>
            </svg>
          </div>

          <div
            className="po-word mt-6 text-[15px] font-light text-white/90"
            style={{
              letterSpacing: '0.34em',
              marginRight: '-0.34em',
              textShadow: '0 1px 16px rgba(0,0,0,0.65)'
            }}
          >
            Sit tall
          </div>
        </div>
      </div>
    </div>
  )
}
